import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { TaskPriority, TaskStatus } from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning' | 'error';
  createdAt: number;
}

interface UiState {
  activeProjectId: string;
  searchQuery: string;
  priorityFilter: TaskPriority | 'all';
  assigneeFilter: string | 'all';
  toasts: ToastMessage[];
  taskModal: {
    open: boolean;
    taskId: string | null;
    defaultStatus: TaskStatus;
  };
}

const initialState: UiState = {
  activeProjectId: 'proj_tasksync_core',
  searchQuery: '',
  priorityFilter: 'all',
  assigneeFilter: 'all',
  toasts: [],
  taskModal: {
    open: false,
    taskId: null,
    defaultStatus: 'todo',
  },
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setActiveProjectId(state, action: PayloadAction<string>) {
      state.activeProjectId = action.payload;
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setPriorityFilter(state, action: PayloadAction<TaskPriority | 'all'>) {
      state.priorityFilter = action.payload;
    },
    setAssigneeFilter(state, action: PayloadAction<string | 'all'>) {
      state.assigneeFilter = action.payload;
    },
    clearFilters(state) {
      state.searchQuery = '';
      state.priorityFilter = 'all';
      state.assigneeFilter = 'all';
    },
    openTaskModal(
      state,
      action: PayloadAction<{ taskId?: string | null; defaultStatus?: TaskStatus }>
    ) {
      state.taskModal = {
        open: true,
        taskId: action.payload.taskId ?? null,
        defaultStatus: action.payload.defaultStatus ?? 'todo',
      };
    },
    closeTaskModal(state) {
      state.taskModal.open = false;
      state.taskModal.taskId = null;
    },
    pushToast(state, action: PayloadAction<Omit<ToastMessage, 'id' | 'createdAt'>>) {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      state.toasts.push({
        ...action.payload,
        id,
        createdAt: Date.now(),
      });
      if (state.toasts.length > 4) {
        state.toasts = state.toasts.slice(-4);
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setActiveProjectId,
  setSearchQuery,
  setPriorityFilter,
  setAssigneeFilter,
  clearFilters,
  openTaskModal,
  closeTaskModal,
  pushToast,
  dismissToast,
} = uiSlice.actions;
export default uiSlice.reducer;
