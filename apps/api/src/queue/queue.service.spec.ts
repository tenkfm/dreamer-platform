import { afterEach, describe, expect, it } from 'vitest';
import { realRedis } from '../../test/redis';
import { QUEUE } from './queue.constants';
import { QueueService } from './queue.service';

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
