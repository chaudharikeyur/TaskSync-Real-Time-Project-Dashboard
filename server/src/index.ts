import { config } from './config.js';
import { createApp } from './app.js';

const { httpServer, db, hub } = createApp();

httpServer.listen(config.port, () => {
  console.log(`TaskSync server listening on http://localhost:${config.port} (${config.nodeEnv})`);
});

const shutdown = (signal: string) => {
  console.log(`Received ${signal}, shutting down gracefully...`);
  hub.io.close();
  httpServer.close(() => {
    db.close();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
