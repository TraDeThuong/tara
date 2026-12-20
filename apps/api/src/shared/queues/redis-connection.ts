import { UnrecoverableError, type Queue, type Worker } from 'bullmq';
import { AppError } from '../errors/app-error.js';
import { logger } from '../logging/logger.js';

const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  'UND_ERR_CONNECT_TIMEOUT',
]);

export interface ParsedRedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
  maxRetriesPerRequest: null;
  enableReadyCheck: true;
  retryStrategy: (times: number) => number;
}

export interface QueueCountsSummary {
  name: string;
  waiting: number;
  active: number;
  delayed: number;
  completed: number;
  failed: number;
}

const shutdownHooks = new Map<string, () => Promise<void>>();
const registeredQueues = new Map<string, Queue>();
const registeredWorkers = new Map<string, Worker>();

/**
 * Parse a `redis://` or `rediss://` URL into BullMQ/ioredis `ConnectionOptions`
 * with `maxRetriesPerRequest: null` (required by BullMQ workers).
 */
export function parseRedisConnectionOptions(redisUrl: string): ParsedRedisConnectionOptions {
  const parsed = new URL(redisUrl);
  const dbSegment = parsed.pathname.replace(/^\//, '');
  const parsedDb = dbSegment ? Number.parseInt(dbSegment, 10) : undefined;

  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(parsedDb !== undefined && Number.isInteger(parsedDb) && parsedDb >= 0 ? { db: parsedDb } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times: number) {
      return Math.min(times * 500, 5_000);
    },
  };
}

/**
 * Transient errors (upstream 429/503/504 or network blips) should trigger BullMQ
 * exponential backoff retries; permanent errors move straight to the failed set.
 */
export function isTransientQueueError(err: unknown): boolean {
  if (err instanceof AppError) {
    return err.statusCode === 429 || err.statusCode === 503 || err.statusCode === 504;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '');
    if (TRANSIENT_NETWORK_CODES.has(code)) {
      return true;
    }
  }

  return false;
}

/**
 * Wrap non-transient failures in BullMQ `UnrecoverableError` so failed jobs skip
 * futile retries and land directly in the dead-letter (`failed`) set for inspection.
 */
export function toBullMqJobError(err: unknown): Error {
  if (isTransientQueueError(err)) {
    return err instanceof Error ? err : new Error(String(err));
  }
  const message = err instanceof Error ? err.message : String(err);
  const jobError = new UnrecoverableError(message);
  jobError.cause = err;
  return jobError;
}

export function registerQueueShutdownHook(name: string, closeFn: () => Promise<void>): void {
  shutdownHooks.set(name, closeFn);
}

export function registerQueueForDiagnostics(name: string, queue: Queue): void {
  registeredQueues.set(name, queue);
}

export function registerWorkerForDiagnostics(name: string, worker: Worker): void {
  registeredWorkers.set(name, worker);
}

export function getDiagnosticTargets(): { queues: Queue[]; workers: Worker[] } {
  return { queues: [...registeredQueues.values()], workers: [...registeredWorkers.values()] };
}

export async function getRegisteredQueueDiagnostics(): Promise<QueueCountsSummary[]> {
  const summaries: QueueCountsSummary[] = [];
  for (const [name, queue] of registeredQueues.entries()) {
    const counts = await queue.getJobCounts(
      'waiting',
      'active',
      'delayed',
      'completed',
      'failed',
    );
    summaries.push({
      name,
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      delayed: counts.delayed ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
    });
  }
  return summaries;
}

export async function closeAllQueues(): Promise<void> {
  const entries = [...shutdownHooks.entries()];
  shutdownHooks.clear();
  registeredQueues.clear();
  registeredWorkers.clear();

  await Promise.allSettled(
    entries.map(async ([name, closeFn]) => {
      try {
        await closeFn();
        logger.info({ queue: name }, 'Closed BullMQ queue/worker cleanly');
      } catch (err) {
        logger.warn({ err, queue: name }, 'Failed while closing BullMQ queue/worker');
      }
    }),
  );
}
