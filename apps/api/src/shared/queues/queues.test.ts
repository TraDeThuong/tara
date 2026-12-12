/**
 * Unit tests for BullMQ/Redis queue helpers and InMemoryInsightsScheduler fallback
 * (Stage 5, Step 5.2). Runs without a live Redis server.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UnrecoverableError } from 'bullmq';
import { InMemoryInsightsScheduler } from '../../modules/insights/insights-scheduler.js';
import { AppError } from '../errors/app-error.js';
import {
  closeAllQueues,
  isTransientQueueError,
  parseRedisConnectionOptions,
  registerQueueShutdownHook,
  toBullMqJobError,
} from './redis-connection.js';

describe('parseRedisConnectionOptions', () => {
  it('parses host, port, auth, db, tls, and sets maxRetriesPerRequest to null', () => {
    const plain = parseRedisConnectionOptions('redis://127.0.0.1:6379/2');
    assert.deepEqual(
      {
        host: plain.host,
        port: plain.port,
        db: plain.db,
        maxRetriesPerRequest: plain.maxRetriesPerRequest,
        enableReadyCheck: plain.enableReadyCheck,
      },
      {
        host: '127.0.0.1',
        port: 6379,
        db: 2,
        maxRetriesPerRequest: null,
        enableReadyCheck: true,
      },
    );

    const secured = parseRedisConnectionOptions('rediss://user:secret%40123@redis.example.com:6380');
    assert.equal(secured.host, 'redis.example.com');
    assert.equal(secured.port, 6380);
    assert.equal(secured.username, 'user');
    assert.equal(secured.password, 'secret@123');
    assert.ok(secured.tls);
  });
});

describe('transient error classification for BullMQ retries', () => {
  it('marks 429/503/504 AppErrors and transient network codes as retryable', () => {
    assert.equal(isTransientQueueError(new AppError(429, 'LLM_RATE_LIMITED', '429')), true);
    assert.equal(isTransientQueueError(new AppError(503, 'LLM_OVERLOADED', '503')), true);
    assert.equal(isTransientQueueError(new AppError(504, 'LLM_TIMEOUT', '504')), true);
    assert.equal(isTransientQueueError({ code: 'ECONNRESET' }), true);
    assert.equal(isTransientQueueError({ code: 'ETIMEDOUT' }), true);
  });

  it('wraps non-transient errors in UnrecoverableError so they skip retries', () => {
    const retryable = toBullMqJobError(new AppError(503, 'LLM_OVERLOADED', 'busy'));
    assert.ok(!(retryable instanceof UnrecoverableError));

    const permanent = toBullMqJobError(AppError.badRequest('VALIDATION_ERROR', 'bad input'));
    assert.ok(permanent instanceof UnrecoverableError);
  });
});

describe('queue shutdown hooks', () => {
  it('invokes registered hooks and clears them on closeAllQueues', async () => {
    let closedCount = 0;
    registerQueueShutdownHook('test-q', async () => {
      closedCount += 1;
    });
    await closeAllQueues();
    await closeAllQueues();
    assert.equal(closedCount, 1);
  });
});

describe('InMemoryInsightsScheduler fallback', () => {
  it('supports SSE subscribe/unsubscribe and idle state queries', () => {
    const scheduler = new InMemoryInsightsScheduler();
    const events: string[] = [];
    const unsubscribe = scheduler.subscribe('owner-1', (event) => {
      events.push(event.syncState);
    });
    assert.equal(scheduler.isQueued('owner-1'), false);
    assert.equal(scheduler.isRunning('owner-1'), false);
    unsubscribe();
    assert.equal(events.length, 0);
  });
});
