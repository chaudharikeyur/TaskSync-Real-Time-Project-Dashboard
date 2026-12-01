import React from 'react';
import { useDispatch } from 'react-redux';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { Task, TaskStatus } from '../../types';
import { openTaskModal } from '../../store/uiSlice';
import { TaskCard } from './TaskCard';

interface KanbanColumnProps {
  status: TaskStatus;
  label: string;
  accent: string;
  badgeClass: string;
  tasks: Task[];
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  status,
  label,
  accent,
  badgeClass,
  tasks,
}) => {
  const dispatch = useDispatch();
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: {
      type: 'column',
      status,
    },
  });

  const totalPoints = tasks.reduce((sum, t) => sum + t.storyPoints, 0);

  return (
    <section
      aria-label={`${label} column`}
      className={`flex min-h-[460px] w-72 shrink-0 flex-col rounded-2xl border border-t-2 bg-slate-900/50 transition ${accent} ${
        isOver ? 'border-indigo-500/60 bg-indigo-500/5' : 'border-slate-800/80'
      } xl:w-auto xl:flex-1`}
    >
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-3">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            {label}
          </h3>
          <span
            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
          >
            {tasks.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">{totalPoints} pts</span>
          <button
            type="button"
            onClick={() => dispatch(openTaskModal({ defaultStatus: status }))}
            aria-label={`Add task to ${label}`}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div ref={setNodeRef} className="flex flex-1 flex-col gap-2.5 p-2.5">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
              Drop tasks here
            </div>
          ) : (
            tasks.map((task) => <TaskCard key={task.id} task={task} />)
          )}
        </SortableContext>
      </div>
    </section>
  );
};
