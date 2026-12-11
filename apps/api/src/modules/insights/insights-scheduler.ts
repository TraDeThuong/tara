import type { InsightsSyncEvent } from '@tara/contracts';
import { isLlmConfigured } from '../../shared/config/env.js';
import { logger } from '../../shared/logging/logger.js';
import { runPortfolioAssessment } from './insights.service.js';

export const INSIGHTS_DEBOUNCE_MS = 20_000;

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

class InMemoryInsightsScheduler implements InsightsJobScheduler {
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

export const insightsScheduler: InsightsJobScheduler = new InMemoryInsightsScheduler();
