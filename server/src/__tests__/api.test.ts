import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { AddressInfo } from 'node:net';
import { createApp, type AppInstance } from '../app.js';

describe('TaskSync API & Socket.io Integration', () => {
  let instance: AppInstance;
  let baseUrl: string;
  let authToken: string;
  let userId: string;

  beforeAll(async () => {
    instance = createApp({ dbPath: ':memory:', skipRateLimit: true });
    await new Promise<void>((resolve) => {
      instance.httpServer.listen(0, () => resolve());
    });
    const addr = instance.httpServer.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    instance.hub.io.close();
    await new Promise<void>((resolve) => {
      instance.httpServer.close(() => resolve());
    });
    instance.db.close();
  });

  it('returns service health status', async () => {
    const res = await request(instance.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(instance.app).get('/api/tasks');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('authenticates seeded user via JWT login and verifies /api/auth/me', async () => {
    const loginRes = await request(instance.app).post('/api/auth/login').send({
      email: 'alex@tasksync.io',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTypeOf('string');
    expect(loginRes.body.user.email).toBe('alex@tasksync.io');

    authToken = loginRes.body.token;
    userId = loginRes.body.user.id;

    const meRes = await request(instance.app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.id).toBe(userId);
  });

  it('registers a new user and prevents duplicate emails', async () => {
    const regRes = await request(instance.app).post('/api/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@tasksync.io',
      password: 'SecurePassword1!',
      role: 'QA Engineer',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.name).toBe('Jordan Lee');

    const dupRes = await request(instance.app).post('/api/auth/register').send({
      name: 'Jordan Two',
      email: 'jordan@tasksync.io',
      password: 'SecurePassword1!',
    });
    expect(dupRes.status).toBe(409);
  });

  it('creates, updates, reorders, and deletes tasks with analytics updates', async () => {
    const createRes = await request(instance.app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        projectId: 'proj_tasksync_core',
        title: 'Write end-to-end verification tests',
        description: 'Verify REST and WebSocket flows',
        status: 'todo',
        priority: 'high',
        storyPoints: 5,
        tags: ['testing', 'ci'],
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.task.id as string;
    expect(createdId).toMatch(/^TSK-\d+$/);

    const reorderRes = await request(instance.app)
      .patch('/api/tasks/reorder')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        projectId: 'proj_tasksync_core',
        taskId: createdId,
        targetStatus: 'done',
        targetPosition: 0,
      });

    expect(reorderRes.status).toBe(200);
    const movedTask = reorderRes.body.tasks.find((t: { id: string }) => t.id === createdId);
    expect(movedTask.status).toBe('done');

    const analyticsRes = await request(instance.app)
      .get('/api/projects/proj_tasksync_core/analytics')
      .set('Authorization', `Bearer ${authToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalTasks).toBeGreaterThanOrEqual(11);
    expect(analyticsRes.body.statusBreakdown.find((s: { status: string }) => s.status === 'done').count).toBeGreaterThanOrEqual(4);

    const delRes = await request(instance.app)
      .delete(`/api/tasks/${createdId}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  it('enforces JWT on Socket.io handshake and broadcasts live task + presence updates', async () => {
    // Reject unauthenticated socket
    await expect(
      new Promise((resolve, reject) => {
        const badSocket = ioClient(baseUrl, { autoConnect: true, reconnection: false });
        badSocket.on('connect', () => {
          badSocket.disconnect();
          resolve('connected');
        });
        badSocket.on('connect_error', (err) => {
          badSocket.disconnect();
          reject(err);
        });
      })
    ).rejects.toThrow();

    // Connect authenticated socket for Maya
    const mayaLogin = await request(instance.app).post('/api/auth/login').send({
      email: 'maya@tasksync.io',
      password: 'Password123!',
    });

    const socket: Socket = ioClient(baseUrl, {
      auth: { token: mayaLogin.body.token },
      transports: ['websocket'],
      reconnection: false,
    });

    const presenceReceived = new Promise<Array<{ email: string }>>((resolve) => {
      socket.on('presence:update', (payload: { users: Array<{ email: string }> }) => {
        if (payload.users.some((u) => u.email === 'maya@tasksync.io')) {
          resolve(payload.users);
        }
      });
    });

    const taskCreatedEvent = new Promise<{ task: { title: string } }>((resolve) => {
      socket.on('task:created', (payload: { task: { title: string } }) => {
        resolve(payload);
      });
    });

    const notifEvent = new Promise<{ taskId: string }>((resolve) => {
      socket.on('notification:created', (payload: { taskId: string }) => {
        resolve(payload);
      });
    });

    const users = await presenceReceived;
    expect(users.some((u) => u.email === 'maya@tasksync.io')).toBe(true);

    // Alex creates a task via REST -> Maya receives real-time Socket.io task:created & notification:created
    const res = await request(instance.app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Realtime socket verification task',
        status: 'in_progress',
        priority: 'urgent',
        storyPoints: 3,
      });

    expect(res.status).toBe(201);
    const createdEvent = await taskCreatedEvent;
    expect(createdEvent.task.title).toBe('Realtime socket verification task');

    const notification = await notifEvent;
    expect(notification.taskId).toBe(res.body.task.id);

    socket.disconnect();
  });
});
