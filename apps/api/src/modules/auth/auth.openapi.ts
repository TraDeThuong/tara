import '../../shared/openapi/extend-zod.js';
import {
  AuthSessionDataSchema,
  AuthUserSchema,
  ChangePasswordBodySchema,
  LoginBodySchema,
} from '@tara/contracts';
import { z } from 'zod';
import { ApiErrorSchema, openApiRegistry } from '../../shared/openapi/registry.js';

export const LoginBodyOpenApiSchema = openApiRegistry.register(
  'LoginBody',
  LoginBodySchema.openapi({
    example: {
      email: 'owner@example.com',
      password: 'your-secure-password',
    },
  }),
);

export const AuthUserOpenApiSchema = openApiRegistry.register(
  'AuthUser',
  AuthUserSchema.openapi({
    example: {
      id: '00000000-0000-4000-8000-000000000001',
      email: 'owner@example.com',
      name: 'TARA Owner',
      role: 'OWNER',
    },
  }),
);

export const AuthSessionResponseOpenApiSchema = openApiRegistry.register(
  'AuthSessionResponse',
  z.object({
    data: AuthSessionDataSchema,
  }),
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/auth/login',
  tags: ['Auth'],
  summary: 'Sign in with email & password and issue an HttpOnly session cookie',
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: LoginBodyOpenApiSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Authenticated successfully; sets HttpOnly session cookie',
      content: {
        'application/json': {
          schema: AuthSessionResponseOpenApiSchema,
        },
      },
    },
    400: {
      description: 'Request validation failed',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    401: {
      description: 'Invalid credentials or inactive account',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    429: {
      description: 'Rate limit exceeded',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
  },
});

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/auth/logout',
  tags: ['Auth'],
  summary: 'Revoke active session in PostgreSQL and clear session cookie',
  security: [{ cookieAuth: [] }],
  responses: {
    204: {
      description: 'Logged out successfully',
    },
    401: {
      description: 'Missing, invalid, or expired session',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    403: {
      description: 'Origin mismatch (CSRF protection)',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
  },
});

export const ChangePasswordBodyOpenApiSchema = openApiRegistry.register(
  'ChangePasswordBody',
  ChangePasswordBodySchema.openapi({
    example: {
      currentPassword: 'your-current-password',
      newPassword: 'a long memorable passphrase',
    },
  }),
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/api/v1/admin/auth/change-password',
  tags: ['Auth'],
  summary:
    'Change password after re-verifying the current one; revokes all sessions and rotates the session cookie',
  security: [{ cookieAuth: [] }],
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: ChangePasswordBodyOpenApiSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Password changed; sets a new HttpOnly session cookie (all previous sessions revoked)',
      content: {
        'application/json': {
          schema: AuthSessionResponseOpenApiSchema,
        },
      },
    },
    400: {
      description:
        'VALIDATION_ERROR (policy: 12–256 chars, must differ from current) or INVALID_CURRENT_PASSWORD',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    401: {
      description: 'Missing, invalid, or expired session',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    403: {
      description: 'Origin mismatch (CSRF protection)',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
    429: {
      description: 'Rate limit exceeded',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/api/v1/admin/auth/me',
  tags: ['Auth'],
  summary: 'Get currently authenticated admin user from session cookie',
  security: [{ cookieAuth: [] }],
  responses: {
    200: {
      description: 'Current authenticated user',
      content: {
        'application/json': {
          schema: AuthSessionResponseOpenApiSchema,
        },
      },
    },
    401: {
      description: 'Missing, invalid, or expired session',
      content: { 'application/json': { schema: ApiErrorSchema } },
    },
  },
});
