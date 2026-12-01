import { io, type Socket } from 'socket.io-client';
import type { ActivityLog, NotificationItem, PresenceUser, Task } from '../types';
import type { AppDispatch, RootState } from '../store';
import { apiSlice } from '../store/apiSlice';
import { logout } from '../store/authSlice';
import {
  resetSocketState,
  setOnlineUsers,
  setReconnectAttempt,
  setSocketStatus,
} from '../store/socketSlice';
import { pushToast } from '../store/uiSlice';

class SocketClientManager {
  private socket: Socket | null = null;
  private activeToken: string | null = null;
  private hasConnectedOnce = false;

  connect(
    token: string,
    projectId: string,
    activeView: string,
    dispatch: AppDispatch,
    getState: () => RootState
  ): void {
    if (this.socket && this.activeToken === token) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    this.disconnect(dispatch);
    this.activeToken = token;
    this.hasConnectedOnce = false;

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

    dispatch(setSocketStatus({ status: 'connecting', error: null }));

    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
      randomizationFactor: 0.3,
    });

    this.socket = socket;

    socket.on('connect', () => {
      const currentProject = getState().ui.activeProjectId || projectId;
      dispatch(setSocketStatus({ status: 'connected', error: null }));
      socket.emit('project:join', { projectId: currentProject, activeView });

      // On reconnection after a drop, invalidate RTK Query caches so missed events are reconciled
      if (this.hasConnectedOnce) {
        dispatch(
          apiSlice.util.invalidateTags([
            { type: 'Tasks', id: currentProject },
            { type: 'Analytics', id: currentProject },
            'Notifications',
          ])
        );
        dispatch(
          pushToast({
            title: 'Back online',
            message: 'Real-time connection restored and board synchronized.',
            variant: 'success',
          })
        );
      }
      this.hasConnectedOnce = true;
    });

    socket.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') {
        dispatch(setSocketStatus({ status: 'disconnected' }));
        return;
      }
      dispatch(setSocketStatus({ status: 'reconnecting', error: `Disconnected (${reason})` }));
    });

    socket.io.on('reconnect_attempt', (attempt) => {
      dispatch(setReconnectAttempt(attempt));
    });

    socket.on('connect_error', (err) => {
      if (err.message === 'INVALID_TOKEN' || err.message === 'UNAUTHORIZED') {
        dispatch(setSocketStatus({ status: 'error', error: 'Session expired' }));
        this.disconnect(dispatch);
        dispatch(logout());
        return;
      }
      dispatch(
        setSocketStatus({
          status: 'reconnecting',
          error: err.message || 'Connection error',
        })
      );
    });

    socket.on('presence:update', (payload: { projectId: string; users: PresenceUser[] }) => {
      dispatch(setOnlineUsers(payload.users));
    });

    socket.on('task:created', (payload: { task: Task; actorId: string }) => {
      const currentUserId = getState().auth.user?.id;
      dispatch(
        apiSlice.util.updateQueryData('getTasks', payload.task.projectId, (draft) => {
          if (!draft.some((t) => t.id === payload.task.id)) {
            draft.push(payload.task);
          }
        })
      );
      dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: payload.task.projectId }]));
      if (payload.actorId !== currentUserId) {
        dispatch(
          pushToast({
            title: `New task ${payload.task.id}`,
            message: payload.task.title,
            variant: 'info',
          })
        );
      }
    });

    socket.on('task:updated', (payload: { task: Task; actorId: string }) => {
      dispatch(
        apiSlice.util.updateQueryData('getTasks', payload.task.projectId, (draft) => {
          const idx = draft.findIndex((t) => t.id === payload.task.id);
          if (idx !== -1) {
            draft[idx] = payload.task;
          } else {
            draft.push(payload.task);
          }
        })
      );
      dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: payload.task.projectId }]));
    });

    socket.on('task:deleted', (payload: { taskId: string; projectId: string }) => {
      dispatch(
        apiSlice.util.updateQueryData('getTasks', payload.projectId, (draft) => {
          const idx = draft.findIndex((t) => t.id === payload.taskId);
          if (idx !== -1) {
            draft.splice(idx, 1);
          }
        })
      );
      dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: payload.projectId }]));
    });

    socket.on('tasks:reordered', (payload: { tasks: Task[]; actorId: string }) => {
      if (payload.tasks.length === 0) return;
      const pid = payload.tasks[0].projectId;
      dispatch(
        apiSlice.util.updateQueryData('getTasks', pid, (draft) => {
          draft.splice(0, draft.length, ...payload.tasks);
        })
      );
      dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: pid }]));
    });

    socket.on('notification:created', (payload: NotificationItem) => {
      dispatch(
        apiSlice.util.updateQueryData('getNotifications', undefined, (draft) => {
          if (!draft.some((n) => n.id === payload.id)) {
            draft.unshift(payload);
          }
        })
      );
      dispatch(
        pushToast({
          title: payload.title,
          message: payload.message,
          variant: 'info',
        })
      );
    });

    socket.on('activity:created', (payload: ActivityLog) => {
      const pid = getState().ui.activeProjectId;
      dispatch(
        apiSlice.util.updateQueryData('getAnalytics', pid, (draft) => {
          if (!draft.activityLogs.some((a) => a.id === payload.id)) {
            draft.activityLogs.unshift(payload);
            if (draft.activityLogs.length > 30) {
              draft.activityLogs.pop();
            }
          }
        })
      );
    });
  }

  updateView(activeView: string): void {
    if (this.socket?.connected) {
      this.socket.emit('presence:view', { activeView });
    }
  }

  reconnectNow(): void {
    if (this.socket && !this.socket.connected) {
      this.socket.connect();
    }
  }

  disconnect(dispatch?: AppDispatch): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeToken = null;
    this.hasConnectedOnce = false;
    if (dispatch) {
      dispatch(resetSocketState());
    }
  }
}

export const socketClient = new SocketClientManager();
