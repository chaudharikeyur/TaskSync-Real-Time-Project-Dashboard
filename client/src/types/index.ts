export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarColor: string;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  createdAt: string;
}

export interface TaskUserSummary {
  id: string;
  name: string;
  avatarColor: string;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assignee: TaskUserSummary | null;
  reporterId: string;
  reporter: TaskUserSummary;
  storyPoints: number;
  tags: string[];
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  optimistic?: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string | null;
  actorName: string | null;
  actorColor: string | null;
  type: string;
  title: string;
  message: string;
  taskId: string | null;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  entityId: string;
  summary: string;
  createdAt: string;
  actor: TaskUserSummary;
}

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

export interface AnalyticsResponse {
  projectId: string;
  summary: {
    totalTasks: number;
    doneTasks: number;
    inProgressTasks: number;
    overdueCount: number;
    totalStoryPoints: number;
    completedStoryPoints: number;
    completionRate: number;
    onlineCount: number;
  };
  statusBreakdown: Array<{ status: TaskStatus; count: number }>;
  priorityBreakdown: Array<{ priority: TaskPriority; count: number }>;
  assigneeWorkload: Array<{
    userId: string;
    name: string;
    avatarColor: string;
    active: number;
    completed: number;
    points: number;
  }>;
  velocitySeries: Array<{ date: string; created: number; completed: number }>;
  activityLogs: ActivityLog[];
}

export type SocketConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export const STATUS_COLUMNS: Array<{
  id: TaskStatus;
  label: string;
  accent: string;
  badgeClass: string;
}> = [
  {
    id: 'backlog',
    label: 'Backlog',
    accent: 'border-t-slate-500',
    badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
  },
  {
    id: 'todo',
    label: 'To Do',
    accent: 'border-t-sky-500',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    accent: 'border-t-indigo-500',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  {
    id: 'in_review',
    label: 'In Review',
    accent: 'border-t-amber-500',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    id: 'done',
    label: 'Done',
    accent: 'border-t-emerald-500',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badge: string; dot: string }
> = {
  low: {
    label: 'Low',
    badge: 'bg-slate-800/80 text-slate-300 border-slate-700',
    dot: 'bg-slate-400',
  },
  medium: {
    label: 'Medium',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
  },
  high: {
    label: 'High',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
  },
  urgent: {
    label: 'Urgent',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
  },
};
