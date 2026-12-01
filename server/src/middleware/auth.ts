import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { AppError } from './errorHandler.js';

export interface AuthPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarColor: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function signAuthToken(user: AuthenticatedUser): string {
  const payload: AuthPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string, db: DatabaseSync): AuthenticatedUser {
  let decoded: AuthPayload;
  try {
    decoded = jwt.verify(token, config.jwtSecret) as AuthPayload;
  } catch {
    throw new AppError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN');
  }

  const row = db
    .prepare('SELECT id, email, name, role, avatar_color FROM users WHERE id = ?')
    .get(decoded.sub) as
    | { id: string; email: string; name: string; role: string; avatar_color: string }
    | undefined;

  if (!row) {
    throw new AppError(401, 'Authenticated user no longer exists.', 'USER_NOT_FOUND');
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    avatarColor: row.avatar_color,
  };
}

export function requireAuth(db: DatabaseSync) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError(401, 'Authorization header missing or malformed.', 'UNAUTHORIZED'));
      return;
    }

    const token = header.slice(7).trim();
    if (!token) {
      next(new AppError(401, 'Authentication token is empty.', 'UNAUTHORIZED'));
      return;
    }

    try {
      req.user = verifyAuthToken(token, db);
      next();
    } catch (err) {
      next(err);
    }
  };
}
