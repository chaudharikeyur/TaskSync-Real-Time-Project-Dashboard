import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import type {
  AnalyticsResponse,
  NotificationItem,
  Project,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '../types';
import { logout } from './authSlice';
import { pushToast } from './uiSlice';
import type { RootState } from './index';

const API_BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : '/api';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (result.error && result.error.status === 401) {
    const url = typeof args === 'string' ? args : args.url;
    if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
      api.dispatch(logout());
    }
  }
  return result;
};

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role?: string;
}

export interface CreateTaskRequest {
  projectId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId?: string | null;
  storyPoints: number;
  tags: string[];
  dueDate?: string | null;
}

export interface UpdateTaskRequest {
  id: string;
  projectId: string;
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string | null;
  storyPoints?: number;
  tags?: string[];
  dueDate?: string | null;
}

export interface ReorderTaskRequest {
  projectId: string;
  taskId: string;
  targetStatus: TaskStatus;
  targetPosition: number;
}

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Tasks', 'Projects', 'Analytics', 'Notifications', 'Users'],
  endpoints: (builder) => ({
    login: builder.mutation<{ token: string; user: User }, LoginRequest>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      }),
    }),
    register: builder.mutation<{ token: string; user: User }, RegisterRequest>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      }),
    }),
    getMe: builder.query<{ user: User }, void>({
      query: () => '/auth/me',
    }),
    getUsers: builder.query<User[], void>({
      query: () => '/auth/users',
      transformResponse: (res: { users: User[] }) => res.users,
      providesTags: ['Users'],
    }),
    getProjects: builder.query<Project[], void>({
      query: () => '/projects',
      transformResponse: (res: { projects: Project[] }) => res.projects,
      providesTags: ['Projects'],
    }),
    getTasks: builder.query<Task[], string>({
      query: (projectId) => `/tasks?projectId=${encodeURIComponent(projectId)}`,
      transformResponse: (res: { tasks: Task[] }) => res.tasks,
      providesTags: (_result, _err, projectId) => [{ type: 'Tasks', id: projectId }],
    }),
    getAnalytics: builder.query<AnalyticsResponse, string>({
      query: (projectId) => `/projects/${encodeURIComponent(projectId)}/analytics`,
      providesTags: (_result, _err, projectId) => [{ type: 'Analytics', id: projectId }],
    }),
    getNotifications: builder.query<NotificationItem[], void>({
      query: () => '/notifications',
      transformResponse: (res: { notifications: NotificationItem[] }) => res.notifications,
      providesTags: ['Notifications'],
    }),
    createTask: builder.mutation<{ task: Task }, CreateTaskRequest>({
      query: (body) => ({
        url: '/tasks',
        method: 'POST',
        body,
      }),
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            apiSlice.util.updateQueryData('getTasks', arg.projectId, (draft) => {
              if (!draft.some((t) => t.id === data.task.id)) {
                draft.push(data.task);
              }
            })
          );
          dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: arg.projectId }]));
        } catch {
          // Handled by UI
        }
      },
    }),
    updateTask: builder.mutation<{ task: Task }, UpdateTaskRequest>({
      query: ({ id, projectId: _projectId, ...patch }) => ({
        url: `/tasks/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: patch,
      }),
      async onQueryStarted({ id, projectId, ...patch }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getTasks', projectId, (draft) => {
            const target = draft.find((t) => t.id === id);
            if (target) {
              Object.assign(target, patch, { optimistic: true });
            }
          })
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(
            apiSlice.util.updateQueryData('getTasks', projectId, (draft) => {
              const idx = draft.findIndex((t) => t.id === id);
              if (idx !== -1) {
                draft[idx] = data.task;
              }
            })
          );
          dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: projectId }]));
        } catch {
          patchResult.undo();
          dispatch(
            pushToast({
              title: 'Update rolled back',
              message: 'Could not save task changes. Reverted to server state.',
              variant: 'error',
            })
          );
        }
      },
    }),
    reorderTask: builder.mutation<{ tasks: Task[] }, ReorderTaskRequest>({
      query: (body) => ({
        url: '/tasks/reorder',
        method: 'PATCH',
        body,
      }),
      async onQueryStarted(
        { projectId, taskId, targetStatus, targetPosition },
        { dispatch, queryFulfilled }
      ) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getTasks', projectId, (draft) => {
            const taskIndex = draft.findIndex((t) => t.id === taskId);
            if (taskIndex === -1) return;
            const [moved] = draft.splice(taskIndex, 1);
            moved.status = targetStatus;
            moved.optimistic = true;

            const targetCol = draft.filter((t) => t.status === targetStatus);
            const otherTasks = draft.filter((t) => t.status !== targetStatus);
            const clamped = Math.max(0, Math.min(targetPosition, targetCol.length));
            targetCol.splice(clamped, 0, moved);
            targetCol.forEach((t, idx) => {
              t.position = idx;
            });

            draft.splice(0, draft.length, ...otherTasks, ...targetCol);
          })
        );

        try {
          const { data } = await queryFulfilled;
          dispatch(
            apiSlice.util.updateQueryData('getTasks', projectId, (draft) => {
              draft.splice(0, draft.length, ...data.tasks);
            })
          );
          dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: projectId }]));
        } catch {
          patchResult.undo();
          dispatch(
            pushToast({
              title: 'Move reverted',
              message: 'Failed to reorder task on server. Board state restored.',
              variant: 'error',
            })
          );
        }
      },
    }),
    deleteTask: builder.mutation<{ deleted: boolean; taskId: string }, { id: string; projectId: string }>({
      query: ({ id }) => ({
        url: `/tasks/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      async onQueryStarted({ id, projectId }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getTasks', projectId, (draft) => {
            const idx = draft.findIndex((t) => t.id === id);
            if (idx !== -1) {
              draft.splice(idx, 1);
            }
          })
        );
        try {
          await queryFulfilled;
          dispatch(apiSlice.util.invalidateTags([{ type: 'Analytics', id: projectId }]));
        } catch {
          patchResult.undo();
          dispatch(
            pushToast({
              title: 'Delete failed',
              message: 'Could not delete task. Card restored.',
              variant: 'error',
            })
          );
        }
      },
    }),
    markNotificationRead: builder.mutation<{ success: boolean; id: string }, string>({
      query: (id) => ({
        url: `/notifications/${encodeURIComponent(id)}/read`,
        method: 'PATCH',
      }),
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getNotifications', undefined, (draft) => {
            const target = draft.find((n) => n.id === id);
            if (target) target.read = true;
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    markAllNotificationsRead: builder.mutation<{ success: boolean }, void>({
      query: () => ({
        url: '/notifications/read-all',
        method: 'PATCH',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData('getNotifications', undefined, (draft) => {
            draft.forEach((n) => {
              n.read = true;
            });
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useGetMeQuery,
  useGetUsersQuery,
  useGetProjectsQuery,
  useGetTasksQuery,
  useGetAnalyticsQuery,
  useGetNotificationsQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useReorderTaskMutation,
  useDeleteTaskMutation,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} = apiSlice;
