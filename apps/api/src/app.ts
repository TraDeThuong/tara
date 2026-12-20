import './shared/openapi/extend-zod.js';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { v1Router } from './routes/v1.js';
import { env, isRedisConfigured } from './shared/config/env.js';
import { prisma } from './shared/db/prisma.js';
import { errorHandler, notFoundHandler } from './shared/errors/error-handler.js';
import { httpLogger } from './shared/logging/logger.js';
import { generateOpenApiDocument } from './shared/openapi/registry.js';
import { getQueueHealth } from './shared/queues/queue-health.js';

const BULK_IMPORT_JSON_LIMIT = '2mb';
const BULK_IMPORT_PATHS = new Set(
  ['skills', 'experiences', 'projects', 'education', 'certifications'].map(
    (entity) => `/api/v1/admin/${entity}/bulk`,
  ),
);

/**
 * Create and configure the Express 5 application instance.
 */
export function createApp(): Express {
  const app = express();
  const helmetMiddleware = helmet();
  const swaggerEnabled = env.NODE_ENV !== 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use((req, res, next) => {
    if (swaggerEnabled && req.path.startsWith('/api-docs')) {
      next();
      return;
    }
    helmetMiddleware(req, res, next);
  });
  app.use(
    cors({
      origin: env.WEB_ORIGIN,
      credentials: true,
    }),
  );
  app.use(httpLogger);
  // Bulk portfolio imports (DEC-049) may carry up to 50 Markdown-heavy items, so only these
  // exact routes get a larger body limit; body-parser skips re-parsing an already-parsed body.
  const bulkJsonParser = express.json({ limit: BULK_IMPORT_JSON_LIMIT });
  app.use((req, res, next) => {
    if (req.method === 'POST' && BULK_IMPORT_PATHS.has(req.path)) {
      bulkJsonParser(req, res, next);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '256kb' }));

  if (swaggerEnabled) {
    const openApiDocument = generateOpenApiDocument();
    app.get('/api-docs.json', (_req, res) => {
      res.json(openApiDocument);
    });
    app.use(
      '/api-docs',
      swaggerUi.serve,
      swaggerUi.setup(openApiDocument, {
        customSiteTitle: 'TARA API Docs',
        swaggerOptions: {
          persistAuthorization: true,
          withCredentials: true,
        },
      }),
    );
  }

  app.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'ok',
        service: 'tara-api',
        database: 'connected',
      });
    } catch (error) {
      res.status(503).json({
        status: 'error',
        service: 'tara-api',
        database: 'disconnected',
      });
      // Log via request logger if available without leaking DB credentials
      _req.log.error({ err: error }, 'Health check failed: database unreachable');
    }
  });

  app.get('/health/queues', async (_req, res) => {
    const health = await getQueueHealth(isRedisConfigured());
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  });

  app.use('/api/v1', v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
