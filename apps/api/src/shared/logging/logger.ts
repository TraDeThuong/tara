import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from '../config/env.js';

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'req.headers["x-goog-api-key"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.passwordHash',
  '*.token',
  '*.tokenHash',
  '*.apiKey',
  '*.geminiApiKey',
  '*.openaiApiKey',
  '*.openAiApiKey',
  '*.secret',
  '*.appPassword',
  '*.smtpPass',
  '*.pass',
  '*.authorization',
  '*.cookie',
  '*["x-api-key"]',
  '*["x-goog-api-key"]',
  '*.r2SecretAccessKey',
  '*.databaseUrl',
  '*.redisUrl',
  '*.*.redisUrl',
  '*.*.password',
  '*.*.currentPassword',
  '*.*.newPassword',
  '*.*.passwordHash',
  '*.*.token',
  '*.*.tokenHash',
  '*.*.apiKey',
  '*.*.geminiApiKey',
  '*.*.openaiApiKey',
  '*.*.openAiApiKey',
  '*.*.secret',
  '*.*.appPassword',
  '*.*.smtpPass',
  '*.*.pass',
  '*.*.authorization',
  '*.*.cookie',
  'err.config.headers.authorization',
  'err.config.headers["x-api-key"]',
  'err.config.headers["x-goog-api-key"]',
  'err.request.headers.authorization',
  'err.request.headers["x-api-key"]',
  'err.request.headers["x-goog-api-key"]',
];

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: REDACT_PATHS,
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});

export const httpLogger = pinoHttp({
  logger,
  genReqId(req: IncomingMessage, res: ServerResponse) {
    const headerId = req.headers['x-request-id'];
    const requestId =
      typeof headerId === 'string' && headerId.trim().length > 0
        ? headerId.trim()
        : crypto.randomUUID();
    res.setHeader('X-Request-Id', requestId);
    return requestId;
  },
  customLogLevel(req: IncomingMessage, res: ServerResponse, err?: Error) {
    if (err || res.statusCode >= 500) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    if (req.url === '/health' || req.url === '/health/queues') {
      return 'debug';
    }
    return 'info';
  },
});
