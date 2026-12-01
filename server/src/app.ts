import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { createDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.js';
import { createProjectsRouter } from './routes/projects.js';
import { createTasksRouter } from './routes/tasks.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createSocketServer, type RealtimeHub } from './socket/socketServer.js';

export interface AppInstance {
  app: express.Express;
  httpServer: http.Server;
  db: DatabaseSync;
  hub: RealtimeHub;
}

export function createApp(options?: { dbPath?: string; skipRateLimit?: boolean }): AppInstance {
  const db = createDatabase(options?.dbPath ?? config.dbPath);
  seedDatabase(db);

  const app = express();
  const httpServer = http.createServer(app);
  const hub = createSocketServer(httpServer, db);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  if (!options?.skipRateLimit && config.nodeEnv !== 'test') {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 60,
      standardHeaders: true,
      legacyHeaders: false,
    });
    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/register', authLimiter);
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'tasksync-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/projects', createProjectsRouter(db, hub));
  app.use('/api/tasks', createTasksRouter(db, hub));
  app.use('/api/notifications', createNotificationsRouter(db));

  // Serve built client bundle in production when present
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const clientDistPath = path.resolve(currentDir, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  app.use(errorHandler);

  return { app, httpServer, db, hub };
}
