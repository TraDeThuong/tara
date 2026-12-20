import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';
import { logger } from '../logging/logger.js';
import { captureError } from '../observability/error-tracking.js';
import type { ApiErrorResponse } from '../types/api.js';
import { AppError } from './app-error.js';

function formatErrorResponse(
  code: string,
  message: string,
  details?: unknown,
): ApiErrorResponse {
  return {
    error: details !== undefined ? { code, message, details } : { code, message },
  };
}

function reportRequestError(err: unknown, req: Request): void {
  const routePath: unknown = req.route?.path;
  captureError(err, {
    source: 'http',
    requestId: typeof req.id === 'string' ? req.id : undefined,
    method: req.method,
    // The route pattern (`/jobs/:id`), never the real URL.
    route: typeof routePath === 'string' ? routePath : undefined,
  });
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    AppError.notFound(
      'ROUTE_NOT_FOUND',
      `Route ${req.method} ${req.originalUrl} not found.`,
    ),
  );
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const reqLogger = req.log ?? logger;

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      reqLogger.error({ err, code: err.code }, err.message);
      reportRequestError(err, req);
    }
    res
      .status(err.statusCode)
      .json(formatErrorResponse(err.code, err.message, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res
      .status(400)
      .json(formatErrorResponse('VALIDATION_ERROR', 'Request validation failed.', details));
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res
      .status(400)
      .json(formatErrorResponse('INVALID_JSON', 'Malformed JSON request body.'));
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    (err as { type?: unknown }).type === 'entity.too.large'
  ) {
    res
      .status(413)
      .json(
        formatErrorResponse(
          'PAYLOAD_TOO_LARGE',
          'Request body is too large. Split the import into smaller batches.',
        ),
      );
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res
        .status(409)
        .json(formatErrorResponse('CONFLICT', 'A record with these unique values already exists.'));
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json(formatErrorResponse('NOT_FOUND', 'Requested record was not found.'));
      return;
    }
  }

  reqLogger.error({ err }, 'Unhandled application error');
  reportRequestError(err, req);
  res
    .status(500)
    .json(formatErrorResponse('INTERNAL_SERVER_ERROR', 'An unexpected error occurred.'));
};
