import React from 'react';

export const LoadingFallback: React.FC<{ label?: string }> = ({
  label = 'Loading workspace module...',
}) => {
  return (
    <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-8">
      <div className="relative h-10 w-10">
        <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-indigo-400" />
      </div>
      <p className="text-sm font-medium text-slate-400">{label}</p>
    </div>
  );
};
