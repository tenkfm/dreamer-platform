import { afterEach, describe, expect, it } from 'vitest';
import { realRedis } from '../../test/redis';
import { ALL_QUEUES, QUEUE, jobId } from './queue.constants';
import { jobContext } from '../logging/job-context';
import { concurrencyOverride, QueueService } from './queue.service';

describe('QueueService (real Redis)', () => {
  const open: Array<{ service: QueueService; redis: { onApplicationShutdown(): Promise<void> } }> =
    [];
  const make = (overrides: Record<string, unknown> = {}) => {
    const { config, redis } = realRedis(overrides);
    const service = new QueueService(redis, config);
    service.onModuleInit();
    open.push({ service, redis });
    return { service, redis };
  };

  afterEach(async () => {
    for (const { service, redis } of open.splice(0)) {
      // Every queue sends its first commands when it is created; closing Redis under them
      // rejects one with "Connection is closed" after the test - Vitest fails the run for it.
      // CI under coverage can take seconds to get there (inside the 10 s hook timeout); ready queues return at once.
      await Promise.race([
        Promise.allSettled(ALL_QUEUES.map((name) => service.getQueue(name).waitUntilReady())),
        new Promise((resolve) => setTimeout(resolve, 7_000)),
      ]);
      await service.onModuleDestroy();
      await redis.onApplicationShutdown();
    }
  });

  it('runs a job through a queue', async () => {
    const { service } = make();
    const done = new Promise<unknown>((resolve) => {
      service.registerWorker<{ n: number }, number>(QUEUE.CLEANUP, async (job) => {
        const result = job.data.n * 2;
        resolve(result);
        return result;
      });
    });
    await service.add(QUEUE.CLEANUP, 'double', { n: 21 });
    await expect(done).resolves.toBe(42);
  });

  it('runs each job inside its log context (queue, name, id, attempt)', async () => {
    const { service } = make();
    const seen = new Promise<unknown>((resolve) => {
      service.registerWorker(QUEUE.PUSH, async () => resolve(jobContext.getStore()));
    });
    const job = await service.add(QUEUE.PUSH, 'interpretation_ready', {}, { jobId: 'ctx-1' });
    await expect(seen).resolves.toEqual({
      queue: 'push',
      jobName: 'interpretation_ready',
      jobId: job.id,
      attempt: 1,
    });
    expect(jobContext.getStore()).toBeUndefined();
  });

  it('keeps one scheduler per repeating job, however often it is scheduled', async () => {
    const { service } = make();
    await service.schedule(QUEUE.MONITOR, 'monitor', 300_000);
    await service.schedule(QUEUE.MONITOR, 'monitor', 300_000);
    expect(await service.getQueue(QUEUE.MONITOR).getJobSchedulersCount()).toBe(1);
    await service.getQueue(QUEUE.MONITOR).removeJobScheduler('monitor-every-300000');
  });

  it('refuses a job id BullMQ would refuse, before it gets there', async () => {
    const { service } = make();
    await expect(service.add(QUEUE.CLEANUP, 'x', {}, { jobId: 'files:abc' })).rejects.toThrow(
      /contains ":"/,
    );
    // What the jobId() parts produce goes through a real queue.
    const job = await service.add(QUEUE.CLEANUP, 'x', {}, { jobId: jobId('files', 'a1b2-c3', 2) });
    expect(job.id).toBe('files.a1b2-c3.2');
  });

  it("lets env tune a queue's concurrency", () => {
    expect(concurrencyOverride('interpret', { QUEUE_CONCURRENCY_INTERPRET: '80' })).toEqual({
      concurrency: 80,
    });
    expect(concurrencyOverride('dream-image', { QUEUE_CONCURRENCY_DREAM_IMAGE: '4' })).toEqual({
      concurrency: 4,
    });
    expect(concurrencyOverride('tts', { QUEUE_CONCURRENCY_TTS: 'lots' })).toEqual({});
    expect(concurrencyOverride('push', {})).toEqual({});
  });

  it('treats a repeated jobId as the same job', async () => {
    const { service } = make();
    const a = await service.add(QUEUE.PUSH, 'p', {}, { jobId: 'dream-1' });
    const b = await service.add(QUEUE.PUSH, 'p', {}, { jobId: 'dream-1' });
    expect(a.id).toBe(b.id);
    expect((await service.counts(QUEUE.PUSH)).waiting).toBe(1);
  });

  it('does not consume when RUN_WORKERS is off', () => {
    const { service } = make({ RUN_WORKERS: false });
    expect(service.registerWorker(QUEUE.TTS, async () => undefined)).toBeNull();
  });

  it('finishes the running job before shutting down', async () => {
    const { service } = make();
    let finished = false;
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    service.registerWorker(QUEUE.INTERPRET, async () => {
      started();
      await new Promise((resolve) => setTimeout(resolve, 400));
      finished = true;
    });
    await service.add(QUEUE.INTERPRET, 'slow', {});
    await running;
    await service.onModuleDestroy();
    expect(finished).toBe(true);
  });

  it('refuses a second worker for the same queue', () => {
    const { service } = make();
    service.registerWorker(QUEUE.SHARE_CARD, async () => undefined);
    expect(() => service.registerWorker(QUEUE.SHARE_CARD, async () => undefined)).toThrow(
      /already registered/,
    );
  });
});
