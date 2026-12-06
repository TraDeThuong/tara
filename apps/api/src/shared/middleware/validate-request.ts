import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../errors/app-error.js';

export interface ValidationSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

interface ValidationIssueDetail {
  location: 'body' | 'params' | 'query';
  path: string;
  message: string;
}

/**
 * Validate `req.body`, `req.params`, and `req.query` using Zod schemas.
 * Stores parsed payloads on `req.validated` (safe under Express 5 read-only `req.query`).
 */
export function validateRequest(schemas: ValidationSchemas): RequestHandler {
  return async (req, _res, next) => {
    const details: ValidationIssueDetail[] = [];
    const validated: NonNullable<typeof req.validated> = {};

    const targets: Array<['body' | 'params' | 'query', ZodType | undefined, unknown]> = [
      ['body', schemas.body, req.body],
      ['params', schemas.params, req.params],
      ['query', schemas.query, req.query],
    ];

    for (const [location, schema, value] of targets) {
      if (!schema) {
        continue;
      }
      const result = await schema.safeParseAsync(value);
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({
            location,
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else {
        validated[location] = result.data;
        if (location === 'body') {
          req.body = result.data;
        }
      }
    }

    if (details.length > 0) {
      next(AppError.badRequest('VALIDATION_ERROR', 'Request validation failed.', details));
      return;
    }

    req.validated = validated;
    next();
  };
}
