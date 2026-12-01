import React from 'react';
import { useDispatch } from 'react-redux';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, GripVertical, Loader2 } from 'lucide-react';
import { PRIORITY_META, type Task } from '../../types';
import { openTaskModal } from '../../store/uiSlice';

interface TaskCardProps {
  task: Task;
  isOverlay?: boolean;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, isOverlay = false }) => {
  const dispatch = useDispatch();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: 'task',
      task,
    },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priority = PRIORITY_META[task.priority];
  const isOverdue =
    task.dueDate &&
    task.status !== 'done' &&
    task.dueDate < new Date().toISOString().slice(0, 10);

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => dispatch(openTaskModal({ taskId: task.id }))}
      className={`group cursor-pointer rounded-xl border bg-slate-900/95 p-3.5 transition ${
        isDragging
          ? 'border-indigo-500/60 opacity-40'
          : isOverlay
          ? 'border-indigo-500 shadow-2xl shadow-indigo-500/20'
          : 'border-slate-800 hover:border-slate-700 hover:bg-slate-900'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-slate-400">
            {task.id}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priority.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${priority.dot}`} />
            {priority.label}
          </span>
          {task.optimistic && (
            <span
              title="Syncing optimistically..."
              className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-300"
            >
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              Sync
            </span>
          )}
        </div>

        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Drag ${task.id}`}
          className="cursor-grab rounded p-1 text-slate-500 opacity-60 transition hover:bg-slate-800 hover:text-slate-200 active:cursor-grabbing group-hover:opacity-100"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      <h4 className="mt-2 text-sm font-medium leading-snug text-slate-100 group-hover:text-white">
        {task.title}
      </h4>

      {task.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
            {task.storyPoints} pt
          </span>
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] ${
                isOverdue ? 'font-medium text-rose-400' : 'text-slate-400'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {task.dueDate}
            </span>
          )}
        </div>

        {task.assignee ? (
          <div
            title={task.assignee.name}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
            style={{ backgroundColor: task.assignee.avatarColor }}
          >
            {task.assignee.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
        ) : (
          <div
            title="Unassigned"
            className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-slate-700 text-[10px] text-slate-500"
          >
            ?
          </div>
        )}
      </div>
    </div>
  );
};
