import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../types';

const TOKEN_KEY = 'tasksync_token';
const USER_KEY = 'tasksync_user';

interface AuthState {
  token: string | null;
  user: User | null;
}

function loadInitialAuth(): AuthState {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? (JSON.parse(rawUser) as User) : null;
    if (token && user) {
      return { token, user };
    }
  } catch {
    // Ignore storage parse failures
  }
  return { token: null, user: null };
}

const initialState: AuthState = loadInitialAuth();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{ token: string; user: User }>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      try {
        localStorage.setItem(TOKEN_KEY, action.payload.token);
        localStorage.setItem(USER_KEY, JSON.stringify(action.payload.user));
      } catch {
        // Ignore storage quota errors
      }
    },
    updateUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      try {
        localStorage.setItem(USER_KEY, JSON.stringify(action.payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    logout(state) {
      state.token = null;
      state.user = null;
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } catch {
        // Ignore storage errors
      }
    },
  },
});

export const { setCredentials, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
