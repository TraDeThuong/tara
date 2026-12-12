import type { RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import type { ApiErrorResponse } from '../types/api.js';

export interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  message: string;
}

/**
 * Create an Express rate limiter that responds with TARA's standard 429 error envelope.
 */
export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        error: {
          code: 'RATE_LIMITED',
          message: options.message,
        },
      };
      res.status(429).json(body);
    },
  });
}

export const authLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many login attempts. Please try again later.',
});

export const changePasswordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: 'Too many password change attempts. Please try again later.',
});

export const publicContactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: 'Too many contact messages submitted. Please try again later.',
});

export const careerAiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many AI Career Assistant requests. Please try again later.',
});

export const mediaPresignLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: 'Too many media upload requests. Please try again later.',
});
