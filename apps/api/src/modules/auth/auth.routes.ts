import './auth.openapi.js';
import { LoginBodySchema, type AuthSessionData, type LoginPayload } from '@tara/contracts';
import { Router } from 'express';
import { env } from '../../shared/config/env.js';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { authLoginLimiter } from '../../shared/middleware/rate-limiters.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import {
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  loginWithPassword,
  revokeSession,
} from './auth.service.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  authLoginLimiter,
  validateRequest({ body: LoginBodySchema }),
  async (req, res) => {
    const body = req.validated!.body as LoginPayload;
    const result = await loginWithPassword({
      email: body.email,
      password: body.password,
      userAgent: req.get('user-agent') ?? null,
      ipAddress: req.ip ?? null,
    });

    res.cookie(env.SESSION_COOKIE_NAME, result.rawToken, getSessionCookieOptions());
    sendSuccess<AuthSessionData>(res, { user: result.user });
  },
);

authRouter.post('/logout', csrfOriginCheck, requireAuth, async (req, res) => {
  await revokeSession(req.auth!.sessionId);
  res.clearCookie(env.SESSION_COOKIE_NAME, getClearSessionCookieOptions());
  res.status(204).send();
});

authRouter.get('/me', requireAuth, (req, res) => {
  sendSuccess<AuthSessionData>(res, { user: req.auth!.user });
});
