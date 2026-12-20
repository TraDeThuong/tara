import * as Sentry from '@sentry/node';
import type { ErrorEvent, EventHint } from '@sentry/node';
import { env } from '../config/env.js';
import { logger } from '../logging/logger.js';

const MAX_MESSAGE_LENGTH = 300;
const FLUSH_TIMEOUT_MS = 2_000;
const ALLOWED_TAGS = ['source', 'requestId', 'method', 'route', 'errorCode', 'queue', 'jobId', 'task'];

export interface ErrorContext {
  source: 'http' | 'queue' | 'background' | 'maintenance' | 'process';
  requestId?: string | undefined;
  method?: string | undefined;
  route?: string | undefined;
  queue?: string | undefined;
  jobId?: string | undefined;
  task?: string | undefined;
}

let enabled = false;

/** Image references look like `ghcr.io/owner/tara-api:sha-abc1234`; Sentry releases cannot contain `/`. */
export function releaseFromImage(image: string | undefined): string | undefined {
  const tag = image?.split('/').pop()?.split(':')[1];
  return tag ? `tara-api@${tag}` : undefined;
}

/**
 * Error messages can quote user content (a JSON parse error includes the input, for example), so
 * quoted text is kept only when it looks like a code identifier.
 */
export function scrubMessage(message: string): string {
  const firstLine = message.trim().split('\n', 1)[0] ?? '';
  return firstLine
    .replace(/(["'`])(.*)\1/g, (match, _quote: string, inner: string) =>
      /^[\w.$-]{1,40}$/.test(inner) ? match : '[redacted]',
    )
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]')
    .replace(/[\w-]{32,}/g, '[token]')
    .slice(0, MAX_MESSAGE_LENGTH);
}

export function getErrorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' && /^\w{1,60}$/.test(code) ? code : undefined;
}

/**
 * Rebuild the event from an allowlist (`DEC-067`): error type, scrubbed message, stack locations, and
 * our own tags. Anything the SDK adds now or later (request, user, variables, breadcrumbs) is dropped.
 */
export function sanitizeEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent {
  const tags = Object.fromEntries(
    Object.entries(event.tags ?? {}).filter(([key]) => ALLOWED_TAGS.includes(key)),
  );
  return {
    type: undefined,
    ...(event.event_id ? { event_id: event.event_id } : {}),
    ...(event.timestamp ? { timestamp: event.timestamp } : {}),
    ...(event.release ? { release: event.release } : {}),
    ...(event.environment ? { environment: event.environment } : {}),
    platform: 'node',
    level: event.level ?? 'error',
    tags,
    exception: {
      values: (event.exception?.values ?? []).map((value) => ({
        ...(value.type ? { type: value.type } : {}),
        // Prisma messages can contain the query arguments, so only the error type and code are sent.
        value: value.type?.startsWith('PrismaClient')
          ? 'Database error (message removed)'
          : scrubMessage(value.value ?? ''),
        stacktrace: {
          frames: (value.stacktrace?.frames ?? []).map((frame) => ({
            ...(frame.filename ? { filename: frame.filename } : {}),
            ...(frame.function ? { function: frame.function } : {}),
            ...(frame.module ? { module: frame.module } : {}),
            ...(frame.lineno ? { lineno: frame.lineno } : {}),
            ...(frame.colno ? { colno: frame.colno } : {}),
            in_app: frame.in_app ?? false,
          })),
        },
      })),
    },
  };
}

/** Start error tracking when `SENTRY_DSN` is set. A bad DSN must never stop the API from starting. */
export function initErrorTracking(options?: Pick<Sentry.NodeOptions, 'dsn' | 'transport'>): void {
  const dsn = options?.dsn ?? env.SENTRY_DSN;
  if (!dsn) {
    return;
  }
  try {
    const release = releaseFromImage(env.TARA_API_IMAGE);
    // No default integrations: they instrument HTTP and record breadcrumbs, which costs memory and
    // collects personal data. `index.ts` already handles uncaught errors.
    const client = Sentry.initWithoutDefaultIntegrations({
      dsn,
      environment: env.NODE_ENV,
      ...(release ? { release } : {}),
      ...(options?.transport ? { transport: options.transport } : {}),
      // Deduplication is left out on purpose: it would hide an error that happens again later.
      integrations: [Sentry.linkedErrorsIntegration()],
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        databaseQueryData: false,
        queues: false,
        stackFrameVariables: false,
        frameContextLines: 0,
        genAI: { inputs: false, outputs: false },
      },
      maxBreadcrumbs: 0,
      beforeSend: sanitizeEvent,
    });
    enabled = Boolean(client?.getDsn());
    if (enabled) {
      logger.info('Error tracking enabled');
    } else {
      logger.warn('SENTRY_DSN is invalid; error tracking is disabled');
    }
  } catch (err) {
    logger.warn({ err }, 'Failed to start error tracking');
  }
}

/** Report an error without ever throwing back into the caller. */
export function captureError(error: unknown, context: ErrorContext): void {
  if (!enabled) {
    return;
  }
  try {
    // Permanent queue failures are wrapped in BullMQ's UnrecoverableError; report the original error.
    const original =
      error instanceof Error && error.name === 'UnrecoverableError' && error.cause
        ? error.cause
        : error;
    const exception = original instanceof Error ? original : new Error('Non-error value thrown');
    const requestId =
      context.requestId && /^[\w-]{1,64}$/.test(context.requestId) ? context.requestId : undefined;
    const tags = { ...context, requestId, errorCode: getErrorCode(original) };
    Sentry.captureException(exception, {
      tags: Object.fromEntries(Object.entries(tags).filter(([, value]) => value !== undefined)),
    });
  } catch (err) {
    logger.warn({ err }, 'Failed to report error');
  }
}

/** Send pending reports before the process exits. */
export async function flushErrorTracking(): Promise<void> {
  if (!enabled) {
    return;
  }
  try {
    await Sentry.flush(FLUSH_TIMEOUT_MS);
  } catch (err) {
    logger.warn({ err }, 'Failed to flush error reports');
  }
}
