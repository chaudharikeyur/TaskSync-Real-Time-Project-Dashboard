import type { Server as HttpServer } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { Server, type Socket } from 'socket.io';
import { config } from '../config.js';
import { verifyAuthToken, type AuthenticatedUser } from '../middleware/auth.js';

export interface PresenceUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarColor: string;
  activeView: string;
  connectedAt: string;
  socketCount: number;
}

interface SocketData {
  user: AuthenticatedUser;
  projectId: string;
  activeView: string;
  connectedAt: string;
}

export interface RealtimeHub {
  io: Server;
  emitToProject: (projectId: string, event: string, payload: unknown) => void;
  emitToUser: (userId: string, event: string, payload: unknown) => void;
  getOnlineUsers: (projectId: string) => PresenceUser[];
}

export function createSocketServer(httpServer: HttpServer, db: DatabaseSync): RealtimeHub {
  const io = new Server(httpServer, {
    cors: {
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    },
    pingInterval: 15000,
    pingTimeout: 10000,
  });

  // Track sockets per project so multi-tab users remain present until all tabs close
  const projectSockets = new Map<string, Set<string>>();

  const getOnlineUsers = (projectId: string): PresenceUser[] => {
    const socketIds = projectSockets.get(projectId);
    if (!socketIds) return [];

    const byUser = new Map<string, PresenceUser>();
    for (const sid of socketIds) {
      const sock = io.sockets.sockets.get(sid) as (Socket & { data: SocketData }) | undefined;
      if (!sock || !sock.data?.user) continue;
      const u = sock.data.user;
      const existing = byUser.get(u.id);
      if (existing) {
        existing.socketCount += 1;
        existing.activeView = sock.data.activeView || existing.activeView;
      } else {
        byUser.set(u.id, {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          avatarColor: u.avatarColor,
          activeView: sock.data.activeView || 'board',
          connectedAt: sock.data.connectedAt,
          socketCount: 1,
        });
      }
    }
    return Array.from(byUser.values());
  };

  const broadcastPresence = (projectId: string) => {
    io.to(`project:${projectId}`).emit('presence:update', {
      projectId,
      users: getOnlineUsers(projectId),
    });
  };

  io.use((socket, next) => {
    const authToken =
      (socket.handshake.auth?.token as string | undefined) ||
      (typeof socket.handshake.headers.authorization === 'string' &&
      socket.handshake.headers.authorization.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7)
        : undefined);

    if (!authToken) {
      next(new Error('UNAUTHORIZED'));
      return;
    }

    try {
      const user = verifyAuthToken(authToken, db);
      (socket.data as SocketData).user = user;
      (socket.data as SocketData).projectId = 'proj_tasksync_core';
      (socket.data as SocketData).activeView = 'board';
      (socket.data as SocketData).connectedAt = new Date().toISOString();
      next();
    } catch {
      next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    const data = socket.data as SocketData;
    const defaultProject = data.projectId || 'proj_tasksync_core';

    socket.join(`user:${data.user.id}`);
    socket.join(`project:${defaultProject}`);

    if (!projectSockets.has(defaultProject)) {
      projectSockets.set(defaultProject, new Set());
    }
    projectSockets.get(defaultProject)!.add(socket.id);

    broadcastPresence(defaultProject);

    socket.on('project:join', (payload: { projectId?: string; activeView?: string }) => {
      const nextProject = payload?.projectId || 'proj_tasksync_core';
      if (data.projectId && data.projectId !== nextProject) {
        socket.leave(`project:${data.projectId}`);
        projectSockets.get(data.projectId)?.delete(socket.id);
        broadcastPresence(data.projectId);
      }

      data.projectId = nextProject;
      if (payload?.activeView) {
        data.activeView = payload.activeView;
      }
      socket.join(`project:${nextProject}`);
      if (!projectSockets.has(nextProject)) {
        projectSockets.set(nextProject, new Set());
      }
      projectSockets.get(nextProject)!.add(socket.id);
      broadcastPresence(nextProject);
    });

    socket.on('presence:view', (payload: { activeView?: string }) => {
      if (payload?.activeView) {
        data.activeView = payload.activeView;
        broadcastPresence(data.projectId);
      }
    });

    socket.on('disconnect', () => {
      if (data.projectId) {
        projectSockets.get(data.projectId)?.delete(socket.id);
        broadcastPresence(data.projectId);
      }
    });
  });

  return {
    io,
    emitToProject: (projectId, event, payload) => {
      io.to(`project:${projectId}`).emit(event, payload);
    },
    emitToUser: (userId, event, payload) => {
      io.to(`user:${userId}`).emit(event, payload);
    },
    getOnlineUsers,
  };
}
