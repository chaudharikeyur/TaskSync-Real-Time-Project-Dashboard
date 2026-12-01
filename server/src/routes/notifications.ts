import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAuth } from '../middleware/auth.js';

export function createNotificationsRouter(db: DatabaseSync): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const user = req.user!;
    const rows = db
      .prepare(
        `SELECT n.*, u.name as actor_name, u.avatar_color as actor_color
         FROM notifications n
         LEFT JOIN users u ON u.id = n.actor_id
         WHERE n.user_id = ?
         ORDER BY n.created_at DESC
         LIMIT 30`
      )
      .all(user.id) as Array<{
      id: string;
      user_id: string;
      actor_id: string | null;
      actor_name: string | null;
      actor_color: string | null;
      type: string;
      title: string;
      message: string;
      task_id: string | null;
      read: number;
      created_at: string;
    }>;

    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        userId: n.user_id,
        actorId: n.actor_id,
        actorName: n.actor_name,
        actorColor: n.actor_color,
        type: n.type,
        title: n.title,
        message: n.message,
        taskId: n.task_id,
        read: Boolean(n.read),
        createdAt: n.created_at,
      })),
    });
  });

  router.patch('/read-all', (req, res) => {
    const user = req.user!;
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(user.id);
    res.json({ success: true });
  });

  router.patch('/:id/read', (req, res) => {
    const user = req.user!;
    db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(
      req.params.id,
      user.id
    );
    res.json({ success: true, id: req.params.id });
  });

  return router;
}
