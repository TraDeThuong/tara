import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extractOrigin(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }

  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

const allowedOrigins = new Set<string>([new URL(env.WEB_ORIGIN).origin]);
if (env.NODE_ENV !== 'production') {
  allowedOrigins.add(`http://localhost:${env.PORT}`);
  allowedOrigins.add(`http://127.0.0.1:${env.PORT}`);
}

/**
 * Validate `Origin` (or fallback `Referer`) against `WEB_ORIGIN` on mutating requests
 * to protect cookie-authenticated endpoints against cross-site request forgery.
 */
export const csrfOriginCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');
  const requestOrigin = extractOrigin(originHeader) ?? extractOrigin(refererHeader);

  if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
    next(AppError.forbidden('CSRF_ORIGIN_MISMATCH', 'Invalid or missing request origin.'));
    return;
  }

  next();
};
