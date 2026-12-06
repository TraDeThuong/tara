import type { RequestHandler } from 'express';
import {
  getClearSessionCookieOptions,
  getSessionByToken,
} from '../../modules/auth/auth.service.js';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { getCookie } from '../utils/cookie.js';

/**
 * Enforce an active `HttpOnly` opaque session cookie and attach `req.auth`.
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const rawToken = getCookie(req.headers.cookie, env.SESSION_COOKIE_NAME);
  if (!rawToken) {
    next(AppError.unauthorized('UNAUTHORIZED', 'Authentication required.'));
    return;
  }

  const session = await getSessionByToken(rawToken);
  if (!session) {
    res.clearCookie(env.SESSION_COOKIE_NAME, getClearSessionCookieOptions());
    next(AppError.unauthorized('UNAUTHORIZED', 'Invalid or expired session.'));
    return;
  }

  req.auth = {
    userId: session.user.id,
    ownerId: session.user.id,
    sessionId: session.sessionId,
    role: session.user.role,
    user: session.user,
  };

  next();
};
