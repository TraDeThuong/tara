import './shared/openapi/extend-zod.js';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { v1Router } from './routes/v1.js';
import { env } from './shared/config/env.js';
import { prisma } from './shared/db/prisma.js';
import { errorHandler, notFoundHandler } from './shared/errors/error-handler.js';
import { httpLogger } from './shared/logging/logger.js';
import { generateOpenApiDocument } from './shared/openapi/registry.js';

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

  app.use('/api/v1', v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
