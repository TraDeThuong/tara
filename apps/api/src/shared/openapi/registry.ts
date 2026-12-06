import './extend-zod.js';
import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { HealthCheckResponseSchema } from '@tara/contracts';
import { z } from 'zod';
import { env } from '../config/env.js';

export const openApiRegistry = new OpenAPIRegistry();

openApiRegistry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: env.SESSION_COOKIE_NAME,
  description: 'HttpOnly session cookie set by POST /api/v1/admin/auth/login (Stage 3).',
});

export const ApiErrorSchema = openApiRegistry.register(
  'ApiError',
  z.object({
    error: z.object({
      code: z.string().openapi({ example: 'VALIDATION_ERROR' }),
      message: z.string().openapi({ example: 'Request validation failed.' }),
      details: z.unknown().optional(),
    }),
  }),
);

export const HealthCheckSchema = openApiRegistry.register(
  'HealthCheck',
  HealthCheckResponseSchema.openapi({
    example: {
      status: 'ok',
      service: 'tara-api',
      database: 'connected',
    },
  }),
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'API & Database liveness check',
  responses: {
    200: {
      description: 'API and PostgreSQL database are healthy',
      content: {
        'application/json': {
          schema: HealthCheckSchema,
        },
      },
    },
    503: {
      description: 'Database is unreachable',
      content: {
        'application/json': {
          schema: HealthCheckSchema,
        },
      },
    },
  },
});

/**
 * Generate the OpenAPI 3.0 document from registered Zod schemas and routes.
 */
export function generateOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(openApiRegistry.definitions);

  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'TARA API',
      version: '1.0.0',
      description:
        'Personal Portfolio, Admin CMS & AI Career Assistant API (auto-generated from Zod schemas).',
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}`,
        description: 'Local development server',
      },
    ],
  });
}
