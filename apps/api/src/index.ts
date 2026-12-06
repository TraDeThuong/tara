import { env } from './shared/config/env.js';
import { createApp } from './app.js';
import { disconnectPrisma } from './shared/db/prisma.js';
import {
  startMaintenanceScheduler,
  stopMaintenanceScheduler,
} from './shared/jobs/maintenance.js';
import { logger } from './shared/logging/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const app = createApp();
const server = app.listen(env.PORT, () => {
  const apiUrl = `http://localhost:${env.PORT}`;
  logger.info(
    {
      port: env.PORT,
      env: env.NODE_ENV,
      webOrigin: env.WEB_ORIGIN,
      trustProxy: env.TRUST_PROXY,
    },
    'TARA API server started',
  );
  startMaintenanceScheduler();
  if (env.NODE_ENV === 'development') {
    console.info(
      [
        `  ➜ API:      ${apiUrl}`,
        `  ➜ Health:   ${apiUrl}/health`,
        `  ➜ Swagger:  ${apiUrl}/api-docs`,
        `  ➜ Web:      ${env.WEB_ORIGIN}`,
      ].join('\n'),
    );
  }
});

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  stopMaintenanceScheduler();
  logger.info({ signal }, 'Graceful shutdown initiated');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  server.close(async (closeError) => {
    if (closeError) {
      logger.error({ err: closeError }, 'Error closing HTTP server');
      process.exitCode = 1;
    }

    try {
      await disconnectPrisma();
      logger.info('Database pool closed cleanly');
    } catch (dbError) {
      logger.error({ err: dbError }, 'Error disconnecting Prisma pool');
      process.exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
      process.exit();
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception; shutting down');
  void shutdown('uncaughtException');
});
