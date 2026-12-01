import React from 'react';
import { useSelector } from 'react-redux';
import { Activity, CircleDot, Users } from 'lucide-react';
import type { RootState } from '../store';
import { useGetAnalyticsQuery, useGetUsersQuery } from '../store/apiSlice';
import { LoadingFallback } from '../components/common/LoadingFallback';
import { TaskModal } from '../components/kanban/TaskModal';

export const TeamActivityPage: React.FC = () => {
  const activeProjectId = useSelector((s: RootState) => s.ui.activeProjectId);
  const onlineUsers = useSelector((s: RootState) => s.socket.onlineUsers);

  const { data: users = [], isLoading: loadingUsers } = useGetUsersQuery();
  const { data: analytics, isLoading: loadingAnalytics } = useGetAnalyticsQuery(activeProjectId);

  if (loadingUsers || loadingAnalytics) {
    return <LoadingFallback label="Loading team presence & activity feed..." />;
  }

  const onlineMap = new Map(onlineUsers.map((u) => [u.id, u]));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Team Directory + Live Presence */}
      <section className="space-y-4 lg:col-span-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <Users className="h-5 w-5 text-indigo-400" />
              Team Presence
            </h1>
            <p className="text-xs text-slate-400">
              {onlineUsers.length} active member{onlineUsers.length === 1 ? '' : 's'} connected via Socket.io
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-900/70">
          {users.map((member) => {
            const live = onlineMap.get(member.id);
            return (
              <div key={member.id} className="flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: member.avatarColor }}
                    >
                      {member.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-900 ${
                        live ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{member.name}</p>
                    <p className="text-xs text-slate-400">{member.role}</p>
                  </div>
                </div>

                {live ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    <CircleDot className="h-3 w-3" />
                    Viewing {live.activeView}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">Offline</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Activity Feed */}
      <section className="space-y-4 lg:col-span-7">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Activity className="h-5 w-5 text-indigo-400" />
            Real-Time Activity Stream
          </h2>
          <p className="text-xs text-slate-400">
            Audited task transitions, creations, and updates streamed live.
          </p>
        </div>

        <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-slate-900/70">
          {!analytics || analytics.activityLogs.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">No activity recorded yet.</p>
          ) : (
            analytics.activityLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 p-4">
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: log.actor.avatarColor }}
                >
                  {log.actor.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-200">
                    <span className="font-semibold text-white">{log.actor.name}</span>{' '}
                    <span className="text-slate-300">{log.summary}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <TaskModal />
    </div>
  );
};

export default TeamActivityPage;
