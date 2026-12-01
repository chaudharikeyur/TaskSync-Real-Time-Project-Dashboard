import type { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

export function seedDatabase(db: DatabaseSync): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) {
    return;
  }

  const demoPasswordHash = bcrypt.hashSync('Password123!', 10);

  const users = [
    {
      id: 'usr_alex',
      name: 'Alex Rivera',
      email: 'alex@tasksync.io',
      role: 'Engineering Lead',
      avatar_color: '#6366f1',
    },
    {
      id: 'usr_maya',
      name: 'Maya Chen',
      email: 'maya@tasksync.io',
      role: 'Staff Frontend',
      avatar_color: '#ec4899',
    },
    {
      id: 'usr_liam',
      name: 'Liam Patel',
      email: 'liam@tasksync.io',
      role: 'Backend Architect',
      avatar_color: '#10b981',
    },
    {
      id: 'usr_sofia',
      name: 'Sofia Novak',
      email: 'sofia@tasksync.io',
      role: 'Product Designer',
      avatar_color: '#f59e0b',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const user of users) {
    insertUser.run(user.id, user.name, user.email, demoPasswordHash, user.role, user.avatar_color);
  }

  const projectId = 'proj_tasksync_core';
  db.prepare(`
    INSERT INTO projects (id, name, key, description)
    VALUES (?, ?, ?, ?)
  `).run(
    projectId,
    'TaskSync Core Platform',
    'TSK',
    'Real-time collaborative project workspace, analytics engine, and enterprise reporting.'
  );

  const now = Date.now();
  const daysAgo = (days: number) => new Date(now - days * 86400000).toISOString();
  const daysFromNow = (days: number) => new Date(now + days * 86400000).toISOString().slice(0, 10);

  const tasks = [
    {
      id: 'TSK-101',
      title: 'Implement JWT refresh token rotation & RBAC guards',
      description: 'Add short-lived access tokens, protected React Router wrappers, and Socket.io handshake verification.',
      status: 'done',
      priority: 'urgent',
      assignee_id: 'usr_liam',
      reporter_id: 'usr_alex',
      story_points: 8,
      tags: ['security', 'auth', 'backend'],
      due_date: daysFromNow(-2),
      position: 0,
      created_at: daysAgo(12),
      updated_at: daysAgo(2),
    },
    {
      id: 'TSK-102',
      title: 'Configure RTK Query cache tags & optimistic rollbacks',
      description: 'Use onQueryStarted and util.updateQueryData to reflect board moves instantly with automatic rollback on API failures.',
      status: 'done',
      priority: 'high',
      assignee_id: 'usr_maya',
      reporter_id: 'usr_alex',
      story_points: 5,
      tags: ['redux', 'rtk-query', 'performance'],
      due_date: daysFromNow(-1),
      position: 1,
      created_at: daysAgo(10),
      updated_at: daysAgo(1),
    },
    {
      id: 'TSK-103',
      title: 'Socket.io presence engine & reconnect state recovery',
      description: 'Track active project viewers, handle exponential backoff reconnection, and resynchronize stale RTK caches.',
      status: 'in_review',
      priority: 'urgent',
      assignee_id: 'usr_alex',
      reporter_id: 'usr_liam',
      story_points: 8,
      tags: ['socket.io', 'realtime', 'presence'],
      due_date: daysFromNow(1),
      position: 0,
      created_at: daysAgo(8),
      updated_at: daysAgo(0),
    },
    {
      id: 'TSK-104',
      title: 'Build ApexCharts sprint velocity & status breakdown widgets',
      description: 'Lazy-load ApexCharts bundle with responsive dark/light themes, burndown curves, and team workload charts.',
      status: 'in_progress',
      priority: 'high',
      assignee_id: 'usr_maya',
      reporter_id: 'usr_sofia',
      story_points: 5,
      tags: ['analytics', 'apexcharts', 'lazy-load'],
      due_date: daysFromNow(3),
      position: 0,
      created_at: daysAgo(6),
      updated_at: daysAgo(0),
    },
    {
      id: 'TSK-105',
      title: 'Multi-sheet Excel (.xlsx) executive report exporter',
      description: 'Export filtered tasks, priority summaries, and assignee capacity metrics into styled Excel workbooks.',
      status: 'in_progress',
      priority: 'medium',
      assignee_id: 'usr_liam',
      reporter_id: 'usr_alex',
      story_points: 5,
      tags: ['excel', 'reporting', 'export'],
      due_date: daysFromNow(4),
      position: 1,
      created_at: daysAgo(5),
      updated_at: daysAgo(1),
    },
    {
      id: 'TSK-106',
      title: 'Refine accessible drag-and-drop card interactions',
      description: 'Support pointer drag, keyboard column moves, and mobile-friendly column switching in Tailwind.',
      status: 'in_review',
      priority: 'medium',
      assignee_id: 'usr_sofia',
      reporter_id: 'usr_maya',
      story_points: 3,
      tags: ['a11y', 'kanban', 'ui'],
      due_date: daysFromNow(2),
      position: 1,
      created_at: daysAgo(7),
      updated_at: daysAgo(1),
    },
    {
      id: 'TSK-107',
      title: 'Add live toast notifications & unread badge persistence',
      description: 'Broadcast task assignments and status transitions to connected teammates with persisted read state.',
      status: 'todo',
      priority: 'high',
      assignee_id: 'usr_alex',
      reporter_id: 'usr_maya',
      story_points: 3,
      tags: ['notifications', 'realtime'],
      due_date: daysFromNow(5),
      position: 0,
      created_at: daysAgo(4),
      updated_at: daysAgo(2),
    },
    {
      id: 'TSK-108',
      title: 'Optimize route-based code splitting & skeleton fallbacks',
      description: 'Split Board, Analytics, and Team Activity routes with React.lazy and Suspense to reduce initial JS payload.',
      status: 'todo',
      priority: 'medium',
      assignee_id: 'usr_maya',
      reporter_id: 'usr_alex',
      story_points: 3,
      tags: ['vite', 'code-splitting'],
      due_date: daysFromNow(6),
      position: 1,
      created_at: daysAgo(3),
      updated_at: daysAgo(3),
    },
    {
      id: 'TSK-109',
      title: 'Design sprint milestone archive & CSV import wizard',
      description: 'Allow teams to archive completed sprints and bulk-import backlog items from legacy trackers.',
      status: 'backlog',
      priority: 'low',
      assignee_id: 'usr_sofia',
      reporter_id: 'usr_alex',
      story_points: 5,
      tags: ['design', 'backlog'],
      due_date: daysFromNow(10),
      position: 0,
      created_at: daysAgo(2),
      updated_at: daysAgo(2),
    },
    {
      id: 'TSK-110',
      title: 'Configure production healthcheck & rate-limiting telemetry',
      description: 'Expose /api/health readiness probe, helmet CSP headers, and auth endpoint brute-force throttling.',
      status: 'done',
      priority: 'high',
      assignee_id: 'usr_liam',
      reporter_id: 'usr_alex',
      story_points: 3,
      tags: ['devops', 'security'],
      due_date: daysFromNow(-3),
      position: 2,
      created_at: daysAgo(9),
      updated_at: daysAgo(3),
    },
  ];

  const insertTask = db.prepare(`
    INSERT INTO tasks (
      id, project_id, title, description, status, priority,
      assignee_id, reporter_id, story_points, tags, due_date,
      position, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const t of tasks) {
    insertTask.run(
      t.id,
      projectId,
      t.title,
      t.description,
      t.status,
      t.priority,
      t.assignee_id,
      t.reporter_id,
      t.story_points,
      JSON.stringify(t.tags),
      t.due_date,
      t.position,
      t.created_at,
      t.updated_at
    );
  }

  const insertLog = db.prepare(`
    INSERT INTO activity_logs (id, project_id, actor_id, action, entity_type, entity_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const logs = [
    {
      actor_id: 'usr_liam',
      action: 'task_moved',
      entity_id: 'TSK-101',
      summary: 'moved TSK-101 to Done',
      created_at: daysAgo(2),
    },
    {
      actor_id: 'usr_maya',
      action: 'task_moved',
      entity_id: 'TSK-102',
      summary: 'completed TSK-102 (RTK Query optimistic updates)',
      created_at: daysAgo(1),
    },
    {
      actor_id: 'usr_alex',
      action: 'task_updated',
      entity_id: 'TSK-103',
      summary: 'moved TSK-103 to In Review',
      created_at: daysAgo(0),
    },
  ];

  for (const l of logs) {
    insertLog.run(
      `act_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      l.actor_id,
      l.action,
      'task',
      l.entity_id,
      l.summary,
      l.created_at
    );
  }

  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, actor_id, type, title, message, task_id, read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of users) {
    insertNotif.run(
      `ntf_${crypto.randomUUID().slice(0, 8)}`,
      u.id,
      'usr_maya',
      'task_updated',
      'Sprint Analytics Ready',
      'Maya Chen updated TSK-104 (ApexCharts sprint velocity & status breakdown widgets).',
      'TSK-104',
      0,
      daysAgo(0)
    );
    insertNotif.run(
      `ntf_${crypto.randomUUID().slice(0, 8)}`,
      u.id,
      'usr_alex',
      'task_moved',
      'Task Ready for Review',
      'Alex Rivera moved TSK-103 (Socket.io presence engine) to In Review.',
      'TSK-103',
      0,
      daysAgo(1)
    );
  }
}
