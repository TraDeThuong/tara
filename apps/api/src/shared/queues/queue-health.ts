import type { Queue } from 'bullmq';
import { getDiagnosticTargets } from './redis-connection.js';

const QUEUE_HEALTH_TIMEOUT_MS = 2_000;

export interface QueueHealth {
  status: 'ok' | 'error';
  redis: 'connected' | 'disconnected' | 'not_configured';
  workers: 'running' | 'stopped' | 'not_configured';
}

let pendingProbe: Promise<unknown> | null = null;

/**
 * BullMQ connections queue commands while Redis is offline, so concurrent checks share
 * one probe instead of piling up commands behind this public endpoint.
 */
function probeRedis(queues: Queue[]): Promise<unknown> {
  pendingProbe ??= Promise.all(queues.map((queue) => queue.getJobCounts('waiting'))).finally(
    () => {
      pendingProbe = null;
    },
  );
  return pendingProbe;
}

async function isRedisReachable(queues: Queue[], timeoutMs: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  try {
    return await Promise.race([
      probeRedis(queues).then(
        () => true,
        () => false,
      ),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Redis and BullMQ worker status. Kept apart from `/health`, which drives the container
 * healthcheck: the public portfolio must stay up when only background jobs are broken.
 */
export async function getQueueHealth(
  redisConfigured: boolean,
  timeoutMs = QUEUE_HEALTH_TIMEOUT_MS,
): Promise<QueueHealth> {
  if (!redisConfigured) {
    return { status: 'ok', redis: 'not_configured', workers: 'not_configured' };
  }

  const { queues, workers } = getDiagnosticTargets();
  const redisUp = queues.length > 0 && (await isRedisReachable(queues, timeoutMs));
  const workersUp =
    workers.length > 0 &&
    workers.length === queues.length &&
    workers.every((worker) => worker.isRunning());

  return {
    status: redisUp && workersUp ? 'ok' : 'error',
    redis: redisUp ? 'connected' : 'disconnected',
    workers: workersUp ? 'running' : 'stopped',
  };
}
