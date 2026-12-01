import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { RealtimeHub } from '../socket/socketServer.js';

export function createProjectsRouter(db: DatabaseSync, hub: RealtimeHub): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (_req, res) => {
    const projects = db
      .prepare('SELECT id, name, key, description, created_at FROM projects ORDER BY created_at ASC')
      .all() as Array<{
      id: string;
      name: string;
      key: string;
      description: string;
      created_at: string;
    }>;

    res.json({
      projects: projects.map((p) => ({
        id: p.id,
        name: p.name,
        key: p.key,
        description: p.description,
        createdAt: p.created_at,
      })),
    });
  });

  router.get('/:id/analytics', (req, res, next) => {
    try {
      const projectId = req.params.id;
      const project = db
        .prepare('SELECT id, name, key FROM projects WHERE id = ?')
        .get(projectId) as { id: string; name: string; key: string } | undefined;

      if (!project) {
        throw new AppError(404, 'Project not found.', 'PROJECT_NOT_FOUND');
      }

      const tasks = db
        .prepare(
          `SELECT t.id, t.status, t.priority, t.story_points, t.due_date, t.created_at, t.updated_at,
                  t.assignee_id, u.name as assignee_name, u.avatar_color as assignee_color
           FROM tasks t
           LEFT JOIN users u ON u.id = t.assignee_id
           WHERE t.project_id = ?`
        )
        .all(projectId) as Array<{
        id: string;
        status: string;
        priority: string;
        story_points: number;
        due_date: string | null;
        created_at: string;
        updated_at: string;
        assignee_id: string | null;
        assignee_name: string | null;
        assignee_color: string | null;
      }>;

      const statusOrder = ['backlog', 'todo', 'in_progress', 'in_review', 'done'] as const;
      const statusCounts: Record<string, number> = {
        backlog: 0,
        todo: 0,
        in_progress: 0,
        in_review: 0,
        done: 0,
      };
      const priorityCounts: Record<string, number> = {
        low: 0,
        medium: 0,
        high: 0,
        urgent: 0,
      };

      const workloadMap = new Map<
        string,
        { userId: string; name: string; avatarColor: string; active: number; completed: number; points: number }
      >();

      let totalStoryPoints = 0;
      let completedStoryPoints = 0;
      let overdueCount = 0;
      const todayIso = new Date().toISOString().slice(0, 10);

      for (const t of tasks) {
        statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
        priorityCounts[t.priority] = (priorityCounts[t.priority] ?? 0) + 1;
        totalStoryPoints += t.story_points;
        if (t.status === 'done') {
          completedStoryPoints += t.story_points;
        }
        if (t.due_date && t.due_date < todayIso && t.status !== 'done') {
          overdueCount += 1;
        }

        const key = t.assignee_id ?? 'unassigned';
        const entry = workloadMap.get(key) ?? {
          userId: key,
          name: t.assignee_name ?? 'Unassigned',
          avatarColor: t.assignee_color ?? '#64748b',
          active: 0,
          completed: 0,
          points: 0,
        };
        if (t.status === 'done') {
          entry.completed += 1;
        } else {
          entry.active += 1;
        }
        entry.points += t.story_points;
        workloadMap.set(key, entry);
      }

      // Build 7-day throughput/velocity series anchored to today
      const velocitySeries: Array<{ date: string; created: number; completed: number }> = [];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 86400000);
        const dayKey = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const created = tasks.filter((t) => t.created_at.slice(0, 10) === dayKey).length;
        const completed = tasks.filter(
          (t) => t.status === 'done' && t.updated_at.slice(0, 10) === dayKey
        ).length;
        velocitySeries.push({ date: label, created, completed });
      }

      const logs = db
        .prepare(
          `SELECT a.id, a.action, a.entity_id, a.summary, a.created_at,
                  u.id as actor_id, u.name as actor_name, u.avatar_color as actor_color
           FROM activity_logs a
           JOIN users u ON u.id = a.actor_id
           WHERE a.project_id = ?
           ORDER BY a.created_at DESC
           LIMIT 30`
        )
        .all(projectId) as Array<{
        id: string;
        action: string;
        entity_id: string;
        summary: string;
        created_at: string;
        actor_id: string;
        actor_name: string;
        actor_color: string;
      }>;

      const totalTasks = tasks.length;
      const doneTasks = statusCounts.done ?? 0;
      const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

      res.json({
        projectId,
        summary: {
          totalTasks,
          doneTasks,
          inProgressTasks: (statusCounts.in_progress ?? 0) + (statusCounts.in_review ?? 0),
          overdueCount,
          totalStoryPoints,
          completedStoryPoints,
          completionRate,
          onlineCount: hub.getOnlineUsers(projectId).length,
        },
        statusBreakdown: statusOrder.map((status) => ({
          status,
          count: statusCounts[status] ?? 0,
        })),
        priorityBreakdown: (['low', 'medium', 'high', 'urgent'] as const).map((priority) => ({
          priority,
          count: priorityCounts[priority] ?? 0,
        })),
        assigneeWorkload: Array.from(workloadMap.values()),
        velocitySeries,
        activityLogs: logs.map((l) => ({
          id: l.id,
          action: l.action,
          entityId: l.entity_id,
          summary: l.summary,
          createdAt: l.created_at,
          actor: {
            id: l.actor_id,
            name: l.actor_name,
            avatarColor: l.actor_color,
          },
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
