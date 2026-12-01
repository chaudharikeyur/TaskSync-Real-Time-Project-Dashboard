import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Kanban,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { store, type RootState } from '../../store';
import { logout } from '../../store/authSlice';
import { apiSlice, useGetProjectsQuery } from '../../store/apiSlice';
import { openTaskModal } from '../../store/uiSlice';
import { socketClient } from '../../services/socketClient';
import { PresenceAvatars } from './PresenceAvatars';
import { NotificationMenu } from './NotificationMenu';
import { ToastStack } from '../common/ToastStack';

const NAV_ITEMS = [
  { to: '/board', label: 'Kanban Board', icon: Kanban, view: 'board' },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3, view: 'analytics' },
  { to: '/team', label: 'Team & Activity', icon: Activity, view: 'team' },
];

export const AppShell: React.FC = () => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { token, user } = useSelector((s: RootState) => s.auth);
  const { status: socketStatus, reconnectAttempt } = useSelector((s: RootState) => s.socket);
  const activeProjectId = useSelector((s: RootState) => s.ui.activeProjectId);

  const { data: projects = [] } = useGetProjectsQuery();
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const activeView =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.to))?.view ?? 'board';

  useEffect(() => {
    if (!token) return;
    socketClient.connect(token, activeProjectId, activeView, dispatch, store.getState);
  }, [token, activeProjectId, dispatch]);

  useEffect(() => {
    socketClient.updateView(activeView);
  }, [activeView]);

  const handleLogout = () => {
    socketClient.disconnect(dispatch);
    dispatch(apiSlice.util.resetApiState());
    dispatch(logout());
    navigate('/login');
  };

  const connectionBadge = (() => {
    switch (socketStatus) {
      case 'connected':
        return (
          <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <Wifi className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Live Sync</span>
          </div>
        );
      case 'reconnecting':
      case 'connecting':
        return (
          <button
            type="button"
            onClick={() => socketClient.reconnectNow()}
            className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300"
          >
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>
              {reconnectAttempt > 0 ? `Reconnecting (#${reconnectAttempt})` : 'Connecting...'}
            </span>
          </button>
        );
      default:
        return (
          <button
            type="button"
            onClick={() => socketClient.reconnectNow()}
            className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline — Retry</span>
          </button>
        );
    }
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900/95 p-4">
      <div>
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-white shadow-lg shadow-indigo-500/25">
              TS
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-white">TaskSync</span>
              <span className="block text-[11px] font-medium text-slate-400">
                Real-Time Workspace
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Active Project
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-slate-100">
            {activeProject?.name ?? 'TaskSync Core Platform'}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">Key: {activeProject?.key ?? 'TSK'}</p>
        </div>

        <nav className="mt-6 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600/15 text-indigo-300 ring-1 ring-indigo-500/30'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {user && (
        <div className="border-t border-slate-800 pt-4">
          <div className="flex items-center gap-3 rounded-xl bg-slate-950/60 p-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-400">{user.role}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 border-r border-slate-800">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            {connectionBadge}
          </div>

          <div className="flex items-center gap-3">
            <PresenceAvatars />
            <NotificationMenu />
            <button
              type="button"
              onClick={() => dispatch(openTaskModal({ defaultStatus: 'todo' }))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Task</span>
            </button>
          </div>
        </header>

        {socketStatus === 'reconnecting' && (
          <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-200">
            Live sync connection interrupted. Attempting automatic reconnection — any changes will resynchronize when restored.
          </div>
        )}

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <ToastStack />
    </div>
  );
};
