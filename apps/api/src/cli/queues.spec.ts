import { randomUUID } from 'node:crypto';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { afterEach, describe, expect, it } from 'vitest';
import { QUEUE } from '../queue/queue.constants';
import { cleanFailed, failedJobs, queueCounts, retryFailed } from './queues';

describe('queues CLI', () => {
  const prefix = `test-cli-${randomUUID().slice(0, 8)}`;
  const connection = new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });
  const closers: Array<() => Promise<unknown>> = [];
  afterEach(async () => {
    while (closers.length) await closers.pop()!();
  });

  it('counts every queue and dates the oldest waiting job', async () => {
    const queue = new Queue(QUEUE.INTERPRET, { connection, prefix });
    closers.push(() => queue.close());
    await queue.add('interpret', { dreamId: 'd1' }, { timestamp: Date.now() - 90_000 });
    await queue.add('interpret', { dreamId: 'd2' });

    const counts = await queueCounts(connection, prefix);
    const interpret = counts.find((c) => c.queue === QUEUE.INTERPRET)!;
    expect(interpret).toMatchObject({ waiting: 2, active: 0, failed: 0, paused: false });
    expect(interpret.oldestWaitingSec).toBeGreaterThanOrEqual(89);
    expect(counts.find((c) => c.queue === QUEUE.PUSH)).toMatchObject({
      waiting: 0,
      oldestWaitingSec: null,
    });
  });

  it('lists failures without job data, and retries them', async () => {
    const queue = new Queue(QUEUE.PUSH, { connection, prefix });
    closers.push(() => queue.close());
    await queue.add('image_ready', { dreamId: 'secret-data' }, { attempts: 1 });
    let fail = true;
    const worker = new Worker(
      QUEUE.PUSH,
      async () => {
        if (fail) throw new Error('APNs said 500\nstack line');
      },
      { connection: connection.duplicate(), prefix },
    );
    closers.push(() => worker.close());
    await new Promise((resolve) => worker.once('failed', resolve));

    const failed = await failedJobs(connection, prefix, QUEUE.PUSH);
    expect(failed).toEqual([
      expect.objectContaining({ name: 'image_ready', attempts: 1, reason: 'APNs said 500' }),
    ]);
    expect(JSON.stringify(failed)).not.toContain('secret-data');

    fail = false;
    const completed = new Promise((resolve) => worker.once('completed', resolve));
    expect(await retryFailed(connection, prefix, QUEUE.PUSH)).toBe(1);
    await completed;
    expect(
      (await queueCounts(connection, prefix)).find((c) => c.queue === QUEUE.PUSH),
    ).toMatchObject({ failed: 0 });
  });

  it('drops failed jobs on request', async () => {
    const queue = new Queue(QUEUE.TTS, { connection, prefix });
    closers.push(() => queue.close());
    await queue.add('lens', { dreamId: 'gone' }, { attempts: 1 });
    const worker = new Worker(
      QUEUE.TTS,
      async () => {
        throw new Error('No record was found');
      },
      { connection: connection.duplicate(), prefix },
    );
    closers.push(() => worker.close());
    await new Promise((resolve) => worker.once('failed', resolve));
    expect(await cleanFailed(connection, prefix, QUEUE.TTS)).toBe(1);
    expect(await failedJobs(connection, prefix, QUEUE.TTS)).toEqual([]);
  });
});
