import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiSlice } from '../store/apiSlice';
import authReducer, { logout, setCredentials } from '../store/authSlice';
import socketReducer, {
  setOnlineUsers,
  setReconnectAttempt,
  setSocketStatus,
} from '../store/socketSlice';
import uiReducer, { openTaskModal, pushToast } from '../store/uiSlice';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { exportProjectToExcel } from '../utils/exportExcel';
import type { Task } from '../types';

function createTestStore() {
  return configureStore({
    reducer: {
      [apiSlice.reducerPath]: apiSlice.reducer,
      auth: authReducer,
      socket: socketReducer,
      ui: uiReducer,
    },
    middleware: (gdm) => gdm().concat(apiSlice.middleware),
  });
}

describe('TaskSync Frontend Store, Auth Guard & Excel Export', () => {
  it('manages JWT credentials, socket reconnection status, and UI state', () => {
    const store = createTestStore();

    store.dispatch(
      setCredentials({
        token: 'jwt-test-token',
        user: {
          id: 'usr_alex',
          name: 'Alex Rivera',
          email: 'alex@tasksync.io',
          role: 'Engineering Lead',
          avatarColor: '#6366f1',
        },
      })
    );
    expect(store.getState().auth.token).toBe('jwt-test-token');

    store.dispatch(setSocketStatus({ status: 'connected' }));
    expect(store.getState().socket.status).toBe('connected');

    store.dispatch(setReconnectAttempt(3));
    expect(store.getState().socket.status).toBe('reconnecting');
    expect(store.getState().socket.reconnectAttempt).toBe(3);

    store.dispatch(
      setOnlineUsers([
        {
          id: 'usr_alex',
          name: 'Alex Rivera',
          email: 'alex@tasksync.io',
          role: 'Engineering Lead',
          avatarColor: '#6366f1',
          activeView: 'board',
          connectedAt: new Date().toISOString(),
          socketCount: 1,
        },
      ])
    );
    expect(store.getState().socket.onlineUsers).toHaveLength(1);

    store.dispatch(openTaskModal({ defaultStatus: 'in_progress' }));
    expect(store.getState().ui.taskModal.open).toBe(true);
    expect(store.getState().ui.taskModal.defaultStatus).toBe('in_progress');

    store.dispatch(
      pushToast({ title: 'Synced', message: 'Board updated', variant: 'success' })
    );
    expect(store.getState().ui.toasts).toHaveLength(1);

    store.dispatch(logout());
    expect(store.getState().auth.token).toBeNull();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    localStorage.clear();
    const store = createTestStore();

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/board']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/board" element={<div>Secret Board</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Instant Demo Access/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Secret Board')).not.toBeInTheDocument();
  });

  it('generates and triggers download for an Excel (.xlsx) workbook', async () => {
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-excel');
    const revokeObjectUrlSpy = vi.fn();
    globalThis.URL.createObjectURL = createObjectUrlSpy;
    globalThis.URL.revokeObjectURL = revokeObjectUrlSpy;

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const sampleTasks: Task[] = [
      {
        id: 'TSK-101',
        projectId: 'proj_tasksync_core',
        title: 'Verify Excel export workbook',
        description: 'Multi-sheet xlsx test',
        status: 'done',
        priority: 'high',
        assigneeId: 'usr_alex',
        assignee: { id: 'usr_alex', name: 'Alex Rivera', avatarColor: '#6366f1' },
        reporterId: 'usr_alex',
        reporter: { id: 'usr_alex', name: 'Alex Rivera', avatarColor: '#6366f1' },
        storyPoints: 5,
        tags: ['excel', 'test'],
        dueDate: '2026-12-10',
        position: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    await exportProjectToExcel(sampleTasks, 'TaskSync Core');

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-excel');

    clickSpy.mockRestore();
  });
});
