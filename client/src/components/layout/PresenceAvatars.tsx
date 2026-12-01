import React from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';

export const PresenceAvatars: React.FC = () => {
  const onlineUsers = useSelector((s: RootState) => s.socket.onlineUsers);

  if (onlineUsers.length === 0) {
    return (
      <span className="hidden text-xs text-slate-500 sm:inline">No teammates online</span>
    );
  }

  const visible = onlineUsers.slice(0, 4);
  const overflow = onlineUsers.length - visible.length;

  return (
    <div className="flex items-center gap-2" title="Live active teammates">
      <div className="flex -space-x-2">
        {visible.map((u) => {
          const initials = u.name
            .split(' ')
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          return (
            <div
              key={u.id}
              title={`${u.name} (${u.role}) • Viewing ${u.activeView}`}
              className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-950 text-[11px] font-semibold text-white shadow-sm"
              style={{ backgroundColor: u.avatarColor }}
            >
              {initials}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
            </div>
          );
        })}
        {overflow > 0 && (
          <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-950 bg-slate-800 text-[11px] font-medium text-slate-300">
            +{overflow}
          </div>
        )}
      </div>
      <span className="hidden text-xs font-medium text-slate-400 md:inline">
        {onlineUsers.length} online
      </span>
    </div>
  );
};
