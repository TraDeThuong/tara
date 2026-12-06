import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { env } from '../config/env.js';

extendZodWithOpenApi(z);

export const openApiRegistry = new OpenAPIRegistry();

openApiRegistry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'tara_session',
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
  z.object({
    status: z.enum(['ok', 'error']).openapi({ example: 'ok' }),
    service: z.string().openapi({ example: 'tara-api' }),
    database: z.enum(['connected', 'disconnected']).openapi({ example: 'connected' }),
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
