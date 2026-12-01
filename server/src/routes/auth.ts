import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const AVATAR_COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6'];

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.string().trim().min(2).max(50).optional().default('Product Engineer'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/register', (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body);
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(input.email);
      if (existing) {
        throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
      }

      const id = `usr_${crypto.randomUUID().slice(0, 8)}`;
      const passwordHash = bcrypt.hashSync(input.password, 10);
      const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, role, avatar_color)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(id, input.name, input.email, passwordHash, input.role, avatarColor);

      const user = {
        id,
        name: input.name,
        email: input.email,
        role: input.role,
        avatarColor,
      };

      const token = signAuthToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', (req, res, next) => {
    try {
      const input = loginSchema.parse(req.body);
      const row = db
        .prepare(
          'SELECT id, name, email, password_hash, role, avatar_color FROM users WHERE email = ?'
        )
        .get(input.email) as
        | {
            id: string;
            name: string;
            email: string;
            password_hash: string;
            role: string;
            avatar_color: string;
          }
        | undefined;

      if (!row || !bcrypt.compareSync(input.password, row.password_hash)) {
        throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const user = {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        avatarColor: row.avatar_color,
      };

      const token = signAuthToken(user);
      res.json({ token, user });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth(db), (req, res) => {
    res.json({ user: req.user });
  });

  router.get('/users', requireAuth(db), (_req, res) => {
    const rows = db
      .prepare('SELECT id, name, email, role, avatar_color FROM users ORDER BY name ASC')
      .all() as Array<{
      id: string;
      name: string;
      email: string;
      role: string;
      avatar_color: string;
    }>;

    res.json({
      users: rows.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatarColor: u.avatar_color,
      })),
    });
  });

  return router;
}
