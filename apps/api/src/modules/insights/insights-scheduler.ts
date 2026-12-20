import type { InsightsSyncEvent } from '@tara/contracts';
import { Queue, Worker } from 'bullmq';
import { env, isLlmConfigured, isRedisConfigured } from '../../shared/config/env.js';
import { logger } from '../../shared/logging/logger.js';
import { captureError } from '../../shared/observability/error-tracking.js';
import {
  parseRedisConnectionOptions,
  registerQueueForDiagnostics,
  registerQueueShutdownHook,
  registerWorkerForDiagnostics,
  toBullMqJobError,
} from '../../shared/queues/redis-connection.js';
import { runPortfolioAssessment } from './insights.service.js';

export const INSIGHTS_DEBOUNCE_MS = 20_000;
export const INSIGHTS_QUEUE_NAME = 'tara-insights';

interface InsightsJobData {
  ownerId: string;
}

export type InsightsSyncSubscriber = (event: InsightsSyncEvent) => void;

/**
 * Scheduler abstraction isolating debounce, single-flight coalescing, and SSE
 * fan-out so Stage 5 can swap in Redis + BullMQ without touching business logic.
 */
export interface InsightsJobScheduler {
  scheduleAutoRefresh(ownerId: string, delayMs?: number): void;
  triggerManualRefresh(
    ownerId: string,
    force: boolean,
  ): Promise<Awaited<ReturnType<typeof runPortfolioAssessment>>>;
  isQueued(ownerId: string): boolean;
  isRunning(ownerId: string): boolean;
  subscribe(ownerId: string, listener: InsightsSyncSubscriber): () => void;
}

export class InMemoryInsightsScheduler implements InsightsJobScheduler {
  private readonly debounceTimers = new Map<string, NodeJS.Timeout>();
  private readonly inFlightByOwner = new Map<
    string,
    Promise<Awaited<ReturnType<typeof runPortfolioAssessment>>>
  >();
  private readonly rerunNeeded = new Set<string>();
  private readonly subscribers = new Map<string, Set<InsightsSyncSubscriber>>();

  private emitSyncEvent(ownerId: string, event: InsightsSyncEvent): void {
    const ownerListeners = this.subscribers.get(ownerId);
    if (!ownerListeners) return;

    for (const listener of ownerListeners) {
      try {
        listener(event);
      } catch (err) {
        logger.warn({ err, ownerId }, 'Insights SSE listener failed');
      }
    }
  }

  isQueued(ownerId: string): boolean {
    return this.debounceTimers.has(ownerId) || this.rerunNeeded.has(ownerId);
  }

  isRunning(ownerId: string): boolean {
    return this.inFlightByOwner.has(ownerId);
  }

  subscribe(ownerId: string, listener: InsightsSyncSubscriber): () => void {
    let set = this.subscribers.get(ownerId);
    if (!set) {
      set = new Set();
      this.subscribers.set(ownerId, set);
    }
    set.add(listener);

    return () => {
      const current = this.subscribers.get(ownerId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.subscribers.delete(ownerId);
      }
    };
  }

  scheduleAutoRefresh(ownerId: string, delayMs = INSIGHTS_DEBOUNCE_MS): void {
    if (!isLlmConfigured()) {
      return;
    }

    if (this.inFlightByOwner.has(ownerId)) {
      this.rerunNeeded.add(ownerId);
      this.emitSyncEvent(ownerId, {
        syncState: 'QUEUED',
        assessmentId: null,
        publishedSnapshotHash: '',
        message: 'Published update queued for follow-up AI assessment.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const existingTimer = this.debounceTimers.get(ownerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    this.emitSyncEvent(ownerId, {
      syncState: 'QUEUED',
      assessmentId: null,
      publishedSnapshotHash: '',
      message: 'Published change detected — AI evaluation scheduled...',
      timestamp: new Date().toISOString(),
    });

    const timer = setTimeout(() => {
      this.debounceTimers.delete(ownerId);
      void this.executeAutoRun(ownerId);
    }, delayMs);

    timer.unref();
    this.debounceTimers.set(ownerId, timer);
  }

  private async executeAutoRun(ownerId: string): Promise<void> {
    if (this.inFlightByOwner.has(ownerId)) {
      this.rerunNeeded.add(ownerId);
      return;
    }

    const promise = runPortfolioAssessment(ownerId, {
      triggerSource: 'AUTO_PUBLISH',
      force: false,
      onSyncEvent: (event) => this.emitSyncEvent(ownerId, event),
    }).finally(() => {
      if (this.inFlightByOwner.get(ownerId) === promise) {
        this.inFlightByOwner.delete(ownerId);
      }
      if (this.rerunNeeded.delete(ownerId)) {
        this.scheduleAutoRefresh(ownerId, 1_500);
      }
    });

    this.inFlightByOwner.set(ownerId, promise);
    await promise;
  }

  async triggerManualRefresh(
    ownerId: string,
    force: boolean,
  ): Promise<Awaited<ReturnType<typeof runPortfolioAssessment>>> {
    const existingTimer = this.debounceTimers.get(ownerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.debounceTimers.delete(ownerId);
    }
    this.rerunNeeded.delete(ownerId);

    const inFlight = this.inFlightByOwner.get(ownerId);
    if (inFlight && !force) {
      return inFlight;
    }
    if (inFlight && force) {
      await inFlight.catch(() => undefined);
    }

    const promise = runPortfolioAssessment(ownerId, {
      triggerSource: 'MANUAL',
      force,
      onSyncEvent: (event) => this.emitSyncEvent(ownerId, event),
    }).finally(() => {
      if (this.inFlightByOwner.get(ownerId) === promise) {
        this.inFlightByOwner.delete(ownerId);
      }
      if (this.rerunNeeded.delete(ownerId)) {
        this.scheduleAutoRefresh(ownerId, 1_500);
      }
    });

    this.inFlightByOwner.set(ownerId, promise);
    return promise;
  }
}

export class BullMQInsightsScheduler implements InsightsJobScheduler {
  private queue: Queue<InsightsJobData> | null = null;
  private worker: Worker<InsightsJobData> | null = null;
  private readonly queuedOwners = new Set<string>();
  private readonly runningOwners = new Set<string>();
  private readonly manualInFlightByOwner = new Map<
    string,
    Promise<Awaited<ReturnType<typeof runPortfolioAssessment>>>
  >();
  private readonly subscribers = new Map<string, Set<InsightsSyncSubscriber>>();

  private emitSyncEvent(ownerId: string, event: InsightsSyncEvent): void {
    const ownerListeners = this.subscribers.get(ownerId);
    if (!ownerListeners) return;

    for (const listener of ownerListeners) {
      try {
        listener(event);
      } catch (err) {
        logger.warn({ err, ownerId }, 'Insights SSE listener failed');
      }
    }
  }

  private getQueue(): Queue<InsightsJobData> {
    if (this.queue) {
      return this.queue;
    }
    if (!env.REDIS_URL) {
      throw new Error('REDIS_URL is required for BullMQInsightsScheduler');
    }

    const queue = new Queue<InsightsJobData>(INSIGHTS_QUEUE_NAME, {
      connection: parseRedisConnectionOptions(env.REDIS_URL),
    });
    queue.on('error', (err) => {
      logger.warn({ err, queue: INSIGHTS_QUEUE_NAME }, 'BullMQ insights queue error');
    });

    this.queue = queue;
    registerQueueForDiagnostics(INSIGHTS_QUEUE_NAME, queue as unknown as Queue);
    registerQueueShutdownHook(INSIGHTS_QUEUE_NAME, () => this.close());
    return queue;
  }

  startWorker(): void {
    if (!env.REDIS_URL || this.worker) {
      return;
    }

    // Ensure the queue + shutdown hook are registered even before the first job arrives.
    this.getQueue();

    const worker = new Worker<InsightsJobData>(
      INSIGHTS_QUEUE_NAME,
      async (job) => {
        const { ownerId } = job.data;
        this.queuedOwners.delete(ownerId);
        this.runningOwners.add(ownerId);

        try {
          await runPortfolioAssessment(ownerId, {
            triggerSource: 'AUTO_PUBLISH',
            force: false,
            rethrowTransientError: true,
            onSyncEvent: (event) => this.emitSyncEvent(ownerId, event),
          });
        } catch (err) {
          throw toBullMqJobError(err);
        } finally {
          this.runningOwners.delete(ownerId);
        }
      },
      {
        connection: parseRedisConnectionOptions(env.REDIS_URL),
        concurrency: 2,
      },
    );

    worker.on('failed', (job, err) => {
      const attempts = job?.opts.attempts ?? 1;
      const attemptsMade = job?.attemptsMade ?? 0;
      const deadLetter = attemptsMade >= attempts || err.name === 'UnrecoverableError';
      logger.warn(
        {
          queue: INSIGHTS_QUEUE_NAME,
          jobId: job?.id,
          ownerId: job?.data.ownerId,
          attemptsMade,
          maxAttempts: attempts,
          deadLetter,
          err,
        },
        'BullMQ insights job failed',
      );
      if (deadLetter) {
        captureError(err, { source: 'queue', queue: INSIGHTS_QUEUE_NAME, jobId: job?.id });
      }
    });

    worker.on('error', (err) => {
      logger.warn({ err, queue: INSIGHTS_QUEUE_NAME }, 'BullMQ insights worker error');
    });

    this.worker = worker;
    registerWorkerForDiagnostics(INSIGHTS_QUEUE_NAME, worker as unknown as Worker);
    logger.info({ queue: INSIGHTS_QUEUE_NAME }, 'BullMQ insights worker started');
  }

  async close(): Promise<void> {
    const worker = this.worker;
    const queue = this.queue;
    this.worker = null;
    this.queue = null;

    if (worker) {
      await worker.close();
    }
    if (queue) {
      await queue.close();
    }
  }

  isQueued(ownerId: string): boolean {
    return this.queuedOwners.has(ownerId);
  }

  isRunning(ownerId: string): boolean {
    return this.runningOwners.has(ownerId) || this.manualInFlightByOwner.has(ownerId);
  }

  subscribe(ownerId: string, listener: InsightsSyncSubscriber): () => void {
    let set = this.subscribers.get(ownerId);
    if (!set) {
      set = new Set();
      this.subscribers.set(ownerId, set);
    }
    set.add(listener);

    return () => {
      const current = this.subscribers.get(ownerId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.subscribers.delete(ownerId);
      }
    };
  }

  scheduleAutoRefresh(ownerId: string, delayMs = INSIGHTS_DEBOUNCE_MS): void {
    if (!isLlmConfigured()) {
      return;
    }

    this.queuedOwners.add(ownerId);
    this.emitSyncEvent(ownerId, {
      syncState: 'QUEUED',
      assessmentId: null,
      publishedSnapshotHash: '',
      message: 'Published change detected — AI evaluation queued...',
      timestamp: new Date().toISOString(),
    });

    const queue = this.getQueue();
    void queue
      .add(
        'auto-assess',
        { ownerId },
        {
          delay: delayMs,
          deduplication: {
            id: `insights:${ownerId}`,
            reschedule: true,
            keepLastIfActive: true,
          },
          attempts: 4,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { count: 25 },
          removeOnFail: { count: 50 },
        },
      )
      .catch((err) => {
        this.queuedOwners.delete(ownerId);
        logger.warn({ err, ownerId }, 'Failed to enqueue BullMQ insights job');
      });
  }

  async triggerManualRefresh(
    ownerId: string,
    force: boolean,
  ): Promise<Awaited<ReturnType<typeof runPortfolioAssessment>>> {
    this.queuedOwners.delete(ownerId);

    try {
      const queue = this.getQueue();
      const dedupId = `insights:${ownerId}`;
      const pendingJobId = await queue.getDeduplicationJobId(dedupId);
      if (pendingJobId) {
        const pendingJob = await queue.getJob(pendingJobId);
        if (pendingJob && (await pendingJob.isDelayed())) {
          await pendingJob.remove().catch(() => undefined);
        }
      }
    } catch (err) {
      logger.warn({ err, ownerId }, 'Unable to cancel pending delayed insights job');
    }

    const inFlight = this.manualInFlightByOwner.get(ownerId);
    if (inFlight && !force) {
      return inFlight;
    }
    if (inFlight && force) {
      await inFlight.catch(() => undefined);
    }

    const promise = runPortfolioAssessment(ownerId, {
      triggerSource: 'MANUAL',
      force,
      onSyncEvent: (event) => this.emitSyncEvent(ownerId, event),
    }).finally(() => {
      if (this.manualInFlightByOwner.get(ownerId) === promise) {
        this.manualInFlightByOwner.delete(ownerId);
      }
    });

    this.manualInFlightByOwner.set(ownerId, promise);
    return promise;
  }
}

export const insightsScheduler: InsightsJobScheduler = isRedisConfigured()
  ? new BullMQInsightsScheduler()
  : new InMemoryInsightsScheduler();

export function startInsightsWorker(): void {
  if (insightsScheduler instanceof BullMQInsightsScheduler) {
    insightsScheduler.startWorker();
  }
}
