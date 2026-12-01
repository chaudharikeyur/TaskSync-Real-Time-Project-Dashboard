import React, { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Download, Filter, Search, X } from 'lucide-react';
import { STATUS_COLUMNS, type Task, type TaskPriority, type TaskStatus } from '../types';
import type { RootState } from '../store';
import {
  useGetAnalyticsQuery,
  useGetProjectsQuery,
  useGetTasksQuery,
  useGetUsersQuery,
  useReorderTaskMutation,
} from '../store/apiSlice';
import {
  clearFilters,
  pushToast,
  setAssigneeFilter,
  setPriorityFilter,
  setSearchQuery,
} from '../store/uiSlice';
import { exportProjectToExcel } from '../utils/exportExcel';
import { KanbanColumn } from '../components/kanban/KanbanColumn';
import { TaskCard } from '../components/kanban/TaskCard';
import { TaskModal } from '../components/kanban/TaskModal';
import { LoadingFallback } from '../components/common/LoadingFallback';

export const BoardPage: React.FC = () => {
  const dispatch = useDispatch();
  const { activeProjectId, searchQuery, priorityFilter, assigneeFilter } = useSelector(
    (s: RootState) => s.ui
  );

  const { data: projects = [] } = useGetProjectsQuery();
  const { data: tasks = [], isLoading } = useGetTasksQuery(activeProjectId);
  const { data: users = [] } = useGetUsersQuery();
  const { data: analytics } = useGetAnalyticsQuery(activeProjectId);
  const [reorderTask] = useReorderTaskMutation();

  const [activeDragTask, setActiveDragTask] = useState<Task | null>(null);
  const [exporting, setExporting] = useState(false);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'all') {
        if (assigneeFilter === 'unassigned' && task.assigneeId !== null) return false;
        if (assigneeFilter !== 'unassigned' && task.assigneeId !== assigneeFilter) return false;
      }
      if (q) {
        const hay = `${task.id} ${task.title} ${task.description} ${task.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, priorityFilter, assigneeFilter]);

  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      backlog: [],
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
    };
    for (const task of filteredTasks) {
      grouped[task.status]?.push(task);
    }
    for (const key of Object.keys(grouped) as TaskStatus[]) {
      grouped[key].sort((a, b) => a.position - b.position);
    }
    return grouped;
  }, [filteredTasks]);

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) setActiveDragTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragTask(null);
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);
    if (draggedId === overId) return;

    const draggedTask = tasks.find((t) => t.id === draggedId);
    if (!draggedTask) return;

    let targetStatus: TaskStatus = draggedTask.status;
    let targetPosition = 0;

    const isColumnDrop = STATUS_COLUMNS.some((c) => c.id === overId);
    if (isColumnDrop) {
      targetStatus = overId as TaskStatus;
      targetPosition = tasks.filter((t) => t.status === targetStatus && t.id !== draggedId).length;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (!overTask) return;
      targetStatus = overTask.status;
      const targetCol = tasks
        .filter((t) => t.status === targetStatus && t.id !== draggedId)
        .sort((a, b) => a.position - b.position);
      const overIdx = targetCol.findIndex((t) => t.id === overId);
      targetPosition = overIdx >= 0 ? overIdx : targetCol.length;
    }

    reorderTask({
      projectId: activeProjectId,
      taskId: draggedId,
      targetStatus,
      targetPosition,
    });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportProjectToExcel(
        filteredTasks,
        activeProject?.name ?? 'TaskSync Board',
        analytics
      );
      dispatch(
        pushToast({
          title: 'Excel exported',
          message: `Downloaded ${filteredTasks.length} tasks to .xlsx workbook.`,
          variant: 'success',
        })
      );
    } catch {
      dispatch(
        pushToast({
          title: 'Export failed',
          message: 'Could not generate Excel workbook.',
          variant: 'error',
        })
      );
    } finally {
      setExporting(false);
    }
  };

  const hasFilters =
    searchQuery.trim() !== '' || priorityFilter !== 'all' || assigneeFilter !== 'all';

  if (isLoading) {
    return <LoadingFallback label="Loading real-time Kanban board..." />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            {activeProject?.name ?? 'Kanban Board'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Drag cards across columns for optimistic updates and instant Socket.io team sync.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-indigo-400" />
          {exporting ? 'Generating .xlsx...' : 'Export Excel (.xlsx)'}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => dispatch(setSearchQuery(e.target.value))}
            placeholder="Search by key, title, or #tag..."
            aria-label="Search tasks"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-slate-500" />
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => dispatch(setPriorityFilter(e.target.value as TaskPriority | 'all'))}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => dispatch(setAssigneeFilter(e.target.value))}
            className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => dispatch(clearFilters())}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Kanban Columns */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUS_COLUMNS.map((col) => (
            <KanbanColumn
              key={col.id}
              status={col.id}
              label={col.label}
              accent={col.accent}
              badgeClass={col.badgeClass}
              tasks={tasksByStatus[col.id]}
            />
          ))}
        </div>

        <DragOverlay>
          {activeDragTask ? <TaskCard task={activeDragTask} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      <TaskModal />
    </div>
  );
};

export default BoardPage;
