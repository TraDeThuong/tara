import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { Queue, Worker } from 'bullmq';
import { getQueueHealth } from './queue-health.js';
import {
  closeAllQueues,
  registerQueueForDiagnostics,
  registerWorkerForDiagnostics,
} from './redis-connection.js';

function register(options: { getJobCounts: () => Promise<unknown>; running: boolean }): void {
  registerQueueForDiagnostics('q', { getJobCounts: options.getJobCounts } as unknown as Queue);
  registerWorkerForDiagnostics('q', { isRunning: () => options.running } as unknown as Worker);
}

describe('getQueueHealth', () => {
  afterEach(() => closeAllQueues());

  it('is ok when Redis is not configured', async () => {
    assert.equal((await getQueueHealth(false)).status, 'ok');
  });

  it('is ok when Redis answers and every worker runs', async () => {
    register({ getJobCounts: async () => ({}), running: true });
    assert.deepEqual(await getQueueHealth(true), {
      status: 'ok',
      redis: 'connected',
      workers: 'running',
    });
  });

  it('reports a stopped worker', async () => {
    register({ getJobCounts: async () => ({}), running: false });
    const health = await getQueueHealth(true);
    assert.equal(health.status, 'error');
    assert.equal(health.workers, 'stopped');
  });

  it('reports an error when no queue or worker was started', async () => {
    assert.equal((await getQueueHealth(true)).status, 'error');
  });

  it('times out instead of hanging, shares one probe, and recovers', async () => {
    let calls = 0;
    let release: () => void = () => undefined;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    register({
      getJobCounts: () => {
        calls += 1;
        return blocked;
      },
      running: true,
    });

    const results = await Promise.all([getQueueHealth(true, 20), getQueueHealth(true, 20)]);
    assert.deepEqual(
      results.map((result) => result.redis),
      ['disconnected', 'disconnected'],
    );
    assert.equal(calls, 1);

    release();
    assert.equal((await getQueueHealth(true, 1_000)).status, 'ok');
  });
});
