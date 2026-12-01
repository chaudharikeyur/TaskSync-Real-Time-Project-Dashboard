import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import type { RealtimeHub } from '../socket/socketServer.js';

const taskStatusEnum = z.enum(['backlog', 'todo', 'in_progress', 'in_review', 'done']);
const taskPriorityEnum = z.enum(['low', 'medium', 'high', 'urgent']);

const createTaskSchema = z.object({
  projectId: z.string().min(1).default('proj_tasksync_core'),
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: z.string().trim().max(2000).optional().default(''),
  status: taskStatusEnum.optional().default('todo'),
  priority: taskPriorityEnum.optional().default('medium'),
  assigneeId: z.string().nullable().optional().default(null),
  storyPoints: z.number().int().min(1).max(21).optional().default(3),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).optional().default([]),
  dueDate: z.string().nullable().optional().default(null),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  assigneeId: z.string().nullable().optional(),
  storyPoints: z.number().int().min(1).max(21).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).optional(),
  dueDate: z.string().nullable().optional(),
  position: z.number().int().min(0).optional(),
});

const reorderSchema = z.object({
  projectId: z.string().min(1).default('proj_tasksync_core'),
  taskId: z.string().min(1),
  targetStatus: taskStatusEnum,
  targetPosition: z.number().int().min(0),
});

interface JoinedTaskRow {
  id: string;
  project_id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assignee_id: string | null;
  reporter_id: string;
  story_points: number;
  tags: string;
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  assignee_name: string | null;
  assignee_color: string | null;
  reporter_name: string;
  reporter_color: string;
}

function serializeTask(row: JoinedTaskRow) {
  let parsedTags: string[] = [];
  try {
    parsedTags = JSON.parse(row.tags);
  } catch {
    parsedTags = [];
  }
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    assigneeId: row.assignee_id,
    assignee: row.assignee_id
      ? {
          id: row.assignee_id,
          name: row.assignee_name ?? 'Unknown',
          avatarColor: row.assignee_color ?? '#64748b',
        }
      : null,
    reporterId: row.reporter_id,
    reporter: {
      id: row.reporter_id,
      name: row.reporter_name,
      avatarColor: row.reporter_color,
    },
    storyPoints: row.story_points,
    tags: parsedTags,
    dueDate: row.due_date,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getTaskById(db: DatabaseSync, taskId: string) {
  const row = db
    .prepare(
      `SELECT t.*,
              a.name as assignee_name, a.avatar_color as assignee_color,
              r.name as reporter_name, r.avatar_color as reporter_color
       FROM tasks t
       LEFT JOIN users a ON a.id = t.assignee_id
       JOIN users r ON r.id = t.reporter_id
       WHERE t.id = ?`
    )
    .get(taskId) as JoinedTaskRow | undefined;

  return row ? serializeTask(row) : null;
}

function createActivityAndNotifications(
  db: DatabaseSync,
  hub: RealtimeHub,
  params: {
    projectId: string;
    actorId: string;
    actorName: string;
    actorColor: string;
    action: string;
    taskId: string;
    summary: string;
    notifTitle: string;
    notifMessage: string;
    targetAssigneeId?: string | null;
  }
) {
  const now = new Date().toISOString();
  const actId = `act_${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(
    `INSERT INTO activity_logs (id, project_id, actor_id, action, entity_type, entity_id, summary, created_at)
     VALUES (?, ?, ?, ?, 'task', ?, ?, ?)`
  ).run(actId, params.projectId, params.actorId, params.action, params.taskId, params.summary, now);

  hub.emitToProject(params.projectId, 'activity:created', {
    id: actId,
    action: params.action,
    entityId: params.taskId,
    summary: params.summary,
    createdAt: now,
    actor: {
      id: params.actorId,
      name: params.actorName,
      avatarColor: params.actorColor,
    },
  });

  // Notify teammates (all other users, prioritizing assignee)
  const recipients = db
    .prepare('SELECT id FROM users WHERE id != ?')
    .all(params.actorId) as Array<{ id: string }>;

  const insertNotif = db.prepare(
    `INSERT INTO notifications (id, user_id, actor_id, type, title, message, task_id, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  );

  for (const r of recipients) {
    const ntfId = `ntf_${crypto.randomUUID().slice(0, 8)}`;
    insertNotif.run(
      ntfId,
      r.id,
      params.actorId,
      params.action,
      params.notifTitle,
      params.notifMessage,
      params.taskId,
      now
    );

    hub.emitToUser(r.id, 'notification:created', {
      id: ntfId,
      userId: r.id,
      actorId: params.actorId,
      actorName: params.actorName,
      actorColor: params.actorColor,
      type: params.action,
      title: params.notifTitle,
      message: params.notifMessage,
      taskId: params.taskId,
      read: false,
      createdAt: now,
    });
  }
}

export function createTasksRouter(db: DatabaseSync, hub: RealtimeHub): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const projectId = (req.query.projectId as string) || 'proj_tasksync_core';
    const rows = db
      .prepare(
        `SELECT t.*,
                a.name as assignee_name, a.avatar_color as assignee_color,
                r.name as reporter_name, r.avatar_color as reporter_color
         FROM tasks t
         LEFT JOIN users a ON a.id = t.assignee_id
         JOIN users r ON r.id = t.reporter_id
         WHERE t.project_id = ?
         ORDER BY t.status ASC, t.position ASC, t.updated_at DESC`
      )
      .all(projectId) as unknown as JoinedTaskRow[];

    res.json({ tasks: rows.map(serializeTask) });
  });

  router.post('/', (req, res, next) => {
    try {
      const input = createTaskSchema.parse(req.body);
      const user = req.user!;

      const project = db.prepare('SELECT id, key FROM projects WHERE id = ?').get(input.projectId) as
        | { id: string; key: string }
        | undefined;
      if (!project) {
        throw new AppError(404, 'Project not found.', 'PROJECT_NOT_FOUND');
      }

      const maxPosRow = db
        .prepare(
          'SELECT COALESCE(MAX(position), -1) as maxPos FROM tasks WHERE project_id = ? AND status = ?'
        )
        .get(input.projectId, input.status) as { maxPos: number };

      // Generate human-friendly unique task key e.g. TSK-111
      const countRow = db
        .prepare("SELECT id FROM tasks WHERE project_id = ? AND id LIKE ?")
        .all(input.projectId, `${project.key}-%`) as Array<{ id: string }>;
      let nextNum = 101;
      for (const row of countRow) {
        const num = Number.parseInt(row.id.split('-')[1] ?? '', 10);
        if (!Number.isNaN(num) && num >= nextNum) {
          nextNum = num + 1;
        }
      }

      const taskId = `${project.key}-${nextNum}`;
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO tasks (
          id, project_id, title, description, status, priority,
          assignee_id, reporter_id, story_points, tags, due_date,
          position, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        taskId,
        input.projectId,
        input.title,
        input.description,
        input.status,
        input.priority,
        input.assigneeId,
        user.id,
        input.storyPoints,
        JSON.stringify(input.tags),
        input.dueDate,
        maxPosRow.maxPos + 1,
        now,
        now
      );

      const task = getTaskById(db, taskId)!;

      hub.emitToProject(input.projectId, 'task:created', {
        task,
        actorId: user.id,
      });

      createActivityAndNotifications(db, hub, {
        projectId: input.projectId,
        actorId: user.id,
        actorName: user.name,
        actorColor: user.avatarColor,
        action: 'task_created',
        taskId,
        summary: `created ${taskId}: ${input.title}`,
        notifTitle: `New Task ${taskId}`,
        notifMessage: `${user.name} created "${input.title}" in ${input.status.replace('_', ' ')}.`,
        targetAssigneeId: input.assigneeId,
      });

      res.status(201).json({ task });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/reorder', (req, res, next) => {
    try {
      const input = reorderSchema.parse(req.body);
      const user = req.user!;

      const existing = db
        .prepare('SELECT id, project_id, title, status, position FROM tasks WHERE id = ?')
        .get(input.taskId) as
        | { id: string; project_id: string; title: string; status: string; position: number }
        | undefined;

      if (!existing) {
        throw new AppError(404, 'Task not found.', 'TASK_NOT_FOUND');
      }

      const now = new Date().toISOString();

      db.exec('BEGIN');
      try {
        // Pull all tasks in target column (excluding moved task)
        const targetColTasks = db
          .prepare(
            'SELECT id FROM tasks WHERE project_id = ? AND status = ? AND id != ? ORDER BY position ASC, updated_at DESC'
          )
          .all(existing.project_id, input.targetStatus, input.taskId) as Array<{ id: string }>;

        const clampedPos = Math.max(0, Math.min(input.targetPosition, targetColTasks.length));
        targetColTasks.splice(clampedPos, 0, { id: input.taskId });

        const updateStmt = db.prepare(
          'UPDATE tasks SET status = ?, position = ?, updated_at = ? WHERE id = ?'
        );
        targetColTasks.forEach((item, index) => {
          updateStmt.run(input.targetStatus, index, now, item.id);
        });

        // Re-index source column if status changed
        if (existing.status !== input.targetStatus) {
          const sourceColTasks = db
            .prepare(
              'SELECT id FROM tasks WHERE project_id = ? AND status = ? ORDER BY position ASC'
            )
            .all(existing.project_id, existing.status) as Array<{ id: string }>;
          const reindexStmt = db.prepare('UPDATE tasks SET position = ? WHERE id = ?');
          sourceColTasks.forEach((item, idx) => {
            reindexStmt.run(idx, item.id);
          });
        }

        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }

      const updatedRows = db
        .prepare(
          `SELECT t.*,
                  a.name as assignee_name, a.avatar_color as assignee_color,
                  r.name as reporter_name, r.avatar_color as reporter_color
           FROM tasks t
           LEFT JOIN users a ON a.id = t.assignee_id
           JOIN users r ON r.id = t.reporter_id
           WHERE t.project_id = ?
           ORDER BY t.status ASC, t.position ASC`
        )
        .all(existing.project_id) as unknown as JoinedTaskRow[];

      const tasks = updatedRows.map(serializeTask);

      hub.emitToProject(existing.project_id, 'tasks:reordered', {
        tasks,
        movedTaskId: input.taskId,
        targetStatus: input.targetStatus,
        actorId: user.id,
      });

      if (existing.status !== input.targetStatus) {
        const statusLabel = input.targetStatus.replace('_', ' ');
        createActivityAndNotifications(db, hub, {
          projectId: existing.project_id,
          actorId: user.id,
          actorName: user.name,
          actorColor: user.avatarColor,
          action: 'task_moved',
          taskId: existing.id,
          summary: `moved ${existing.id} to ${statusLabel}`,
          notifTitle: `Task Moved (${existing.id})`,
          notifMessage: `${user.name} moved "${existing.title}" to ${statusLabel}.`,
        });
      }

      res.json({ tasks });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', (req, res, next) => {
    try {
      const taskId = req.params.id;
      const input = updateTaskSchema.parse(req.body);
      const user = req.user!;

      const existing = db
        .prepare('SELECT * FROM tasks WHERE id = ?')
        .get(taskId) as
        | {
            id: string;
            project_id: string;
            title: string;
            description: string;
            status: string;
            priority: string;
            assignee_id: string | null;
            story_points: number;
            tags: string;
            due_date: string | null;
            position: number;
          }
        | undefined;

      if (!existing) {
        throw new AppError(404, 'Task not found.', 'TASK_NOT_FOUND');
      }

      const now = new Date().toISOString();
      const nextTitle = input.title ?? existing.title;
      const nextDescription = input.description ?? existing.description;
      const nextStatus = input.status ?? existing.status;
      const nextPriority = input.priority ?? existing.priority;
      const nextAssignee = input.assigneeId !== undefined ? input.assigneeId : existing.assignee_id;
      const nextPoints = input.storyPoints ?? existing.story_points;
      const nextTags = input.tags ? JSON.stringify(input.tags) : existing.tags;
      const nextDueDate = input.dueDate !== undefined ? input.dueDate : existing.due_date;
      const nextPosition = input.position ?? existing.position;

      db.prepare(
        `UPDATE tasks
         SET title = ?, description = ?, status = ?, priority = ?,
             assignee_id = ?, story_points = ?, tags = ?, due_date = ?,
             position = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        nextTitle,
        nextDescription,
        nextStatus,
        nextPriority,
        nextAssignee,
        nextPoints,
        nextTags,
        nextDueDate,
        nextPosition,
        now,
        taskId
      );

      const task = getTaskById(db, taskId)!;

      hub.emitToProject(existing.project_id, 'task:updated', {
        task,
        actorId: user.id,
      });

      const statusChanged = input.status && input.status !== existing.status;
      createActivityAndNotifications(db, hub, {
        projectId: existing.project_id,
        actorId: user.id,
        actorName: user.name,
        actorColor: user.avatarColor,
        action: statusChanged ? 'task_moved' : 'task_updated',
        taskId,
        summary: statusChanged
          ? `moved ${taskId} to ${nextStatus.replace('_', ' ')}`
          : `updated ${taskId} (${nextTitle})`,
        notifTitle: statusChanged ? `Task Status Updated (${taskId})` : `Task Updated (${taskId})`,
        notifMessage: statusChanged
          ? `${user.name} moved "${nextTitle}" to ${nextStatus.replace('_', ' ')}.`
          : `${user.name} updated "${nextTitle}".`,
        targetAssigneeId: nextAssignee,
      });

      res.json({ task });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', (req, res, next) => {
    try {
      const taskId = req.params.id;
      const user = req.user!;

      const existing = db
        .prepare('SELECT id, project_id, title FROM tasks WHERE id = ?')
        .get(taskId) as { id: string; project_id: string; title: string } | undefined;

      if (!existing) {
        throw new AppError(404, 'Task not found.', 'TASK_NOT_FOUND');
      }

      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);

      hub.emitToProject(existing.project_id, 'task:deleted', {
        taskId,
        projectId: existing.project_id,
        actorId: user.id,
      });

      createActivityAndNotifications(db, hub, {
        projectId: existing.project_id,
        actorId: user.id,
        actorName: user.name,
        actorColor: user.avatarColor,
        action: 'task_deleted',
        taskId,
        summary: `deleted ${taskId} (${existing.title})`,
        notifTitle: `Task Removed (${taskId})`,
        notifMessage: `${user.name} deleted "${existing.title}".`,
      });

      res.json({ deleted: true, taskId });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
