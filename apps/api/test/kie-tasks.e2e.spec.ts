import type { INestApplication } from '@nestjs/common';
import type { KieTask } from '@prisma/client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KIE_CLIENT, type KieTaskInfo } from '../src/ai/kie/kie.client';
import { KIE_POLL_JOB, KieTasksService } from '../src/ai/kie/kie-tasks.service';
import { createTestApp, fakeQueue } from './app';
import { resetDatabase, testPrisma } from './database';
import { fakeKie } from './fake-kie';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('kie.ai tasks', () => {
  let app: INestApplication;
  let kie: ReturnType<typeof fakeKie>;
  let queue: ReturnType<typeof fakeQueue>;
  let tasks: KieTasksService;
  let finished: Array<{ task: KieTask; info: KieTaskInfo }>;
  let handlerFails: number;

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    kie = fakeKie();
    queue = fakeQueue();
    app = await createTestApp({ real: true, queue, overrides: [[KIE_CLIENT, kie]] });
    tasks = app.get(KieTasksService);
    finished = [];
    handlerFails = 0;
    tasks.register('image', {
      finished: async (task, info) => {
        if (handlerFails > 0) {
          handlerFails -= 1;
          throw new Error('download failed');
        }
        finished.push({ task, info });
      },
    });
  });
  afterEach(() => app.close());

  const start = () =>
    tasks.start({
      kind: 'image',
      model: 'kie-image-model',
      input: { prompt: 'x' },
      userId: null,
      dreamId: null,
    });
  const callback = (taskId: string, secret = 'test-kie-callback-secret') =>
    request(app.getHttpServer())
      .post(`/v1/webhooks/kie?secret=${secret}`)
      .send({ code: 200, msg: 'done', data: { taskId, state: 'success' } });
  const polls = () => queue.added.filter((j) => j.name === KIE_POLL_JOB);

  it('creates the task with the callback URL and schedules the polling fallback', async () => {
    const taskId = await start();
    expect(kie.created[0]!.callBackUrl).toBe(
      'https://api.dreamer.test/v1/webhooks/kie?secret=test-kie-callback-secret',
    );
    expect(await prisma.kieTask.findUnique({ where: { id: taskId } })).toMatchObject({
      state: 'pending',
      kind: 'image',
    });
    expect(polls()[0]).toMatchObject({
      queue: 'dream-image',
      data: { taskId },
      options: { delay: 15_000, jobId: `kie-poll:${taskId}:0` },
    });
  });

  it('the callback needs the secret; with it, a check is queued at once', async () => {
    const taskId = await start();
    await callback(taskId, 'wrong').expect(401);
    await callback(taskId).expect(200, { accepted: true });
    expect(polls().at(-1)).toMatchObject({ data: { taskId }, options: { delay: 0 } });
    await callback('someone-elses-task').expect(200, { accepted: false });
  });

  it('polling keeps checking while pending, then finishes once and bills the task', async () => {
    const taskId = await start();
    await tasks.poll(taskId);
    expect(polls().at(-1)).toMatchObject({
      options: { delay: 5000, jobId: `kie-poll:${taskId}:1` },
    });
    expect(finished).toHaveLength(0);

    kie.succeed(taskId);
    await tasks.poll(taskId);
    await tasks.poll(taskId); // a late poll, or the callback's check: nothing more happens
    await callback(taskId).expect(200, { accepted: true });
    expect(finished).toHaveLength(1);
    expect(finished[0]!.info.resultUrls).toEqual([`https://tempfile.kie.test/${taskId}.png`]);
    expect(await prisma.kieTask.findUnique({ where: { id: taskId } })).toMatchObject({
      state: 'success',
      resultUrls: [`https://tempfile.kie.test/${taskId}.png`],
    });
    const usage = await prisma.aiUsage.findMany();
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({
      kind: 'image',
      provider: 'kie',
      model: 'kie-image-model',
      success: true,
    });
  });

  it('two checks at once finish the task once', async () => {
    const taskId = await start();
    kie.succeed(taskId);
    await Promise.all([tasks.poll(taskId), tasks.poll(taskId), tasks.poll(taskId)]);
    expect(finished).toHaveLength(1);
    expect(await prisma.aiUsage.count()).toBe(1);
  });

  it('a failed handler (download) leaves the task pending for the next check', async () => {
    const taskId = await start();
    kie.succeed(taskId);
    handlerFails = 1;
    await tasks.poll(taskId);
    expect((await prisma.kieTask.findUnique({ where: { id: taskId } }))?.state).toBe('pending');
    await tasks.poll(taskId);
    expect(finished).toHaveLength(1);
  });

  it('a failure at kie.ai reaches the handler and is billed as failed', async () => {
    const taskId = await start();
    kie.fail(taskId, '500', 'Internal error');
    await tasks.poll(taskId);
    expect(finished[0]!.info).toMatchObject({ state: 'fail', failCode: '500' });
    expect(await prisma.aiUsage.findFirst()).toMatchObject({ success: false, errorCode: '500' });
  });

  it('a task that never ends is failed after the timeout', async () => {
    const taskId = await start();
    await prisma.kieTask.update({
      where: { id: taskId },
      data: { createdAt: new Date(Date.now() - 181_000) },
    });
    await tasks.poll(taskId);
    expect(finished[0]!.info).toMatchObject({ state: 'fail', failCode: 'timeout' });
    expect((await prisma.kieTask.findUnique({ where: { id: taskId } }))?.state).toBe('fail');
  });
});
