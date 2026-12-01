import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { PresenceUser, SocketConnectionStatus } from '../types';

interface SocketState {
  status: SocketConnectionStatus;
  reconnectAttempt: number;
  lastConnectedAt: string | null;
  lastError: string | null;
  onlineUsers: PresenceUser[];
}

const initialState: SocketState = {
  status: 'disconnected',
  reconnectAttempt: 0,
  lastConnectedAt: null,
  lastError: null,
  onlineUsers: [],
};

const socketSlice = createSlice({
  name: 'socket',
  initialState,
  reducers: {
    setSocketStatus(
      state,
      action: PayloadAction<{ status: SocketConnectionStatus; error?: string | null }>
    ) {
      state.status = action.payload.status;
      if (action.payload.status === 'connected') {
        state.reconnectAttempt = 0;
        state.lastConnectedAt = new Date().toISOString();
        state.lastError = null;
      } else if (action.payload.error !== undefined) {
        state.lastError = action.payload.error;
      }
    },
    setReconnectAttempt(state, action: PayloadAction<number>) {
      state.reconnectAttempt = action.payload;
      state.status = 'reconnecting';
    },
    setOnlineUsers(state, action: PayloadAction<PresenceUser[]>) {
      state.onlineUsers = action.payload;
    },
    resetSocketState() {
      return initialState;
    },
  },
});

export const { setSocketStatus, setReconnectAttempt, setOnlineUsers, resetSocketState } =
  socketSlice.actions;
export default socketSlice.reducer;
