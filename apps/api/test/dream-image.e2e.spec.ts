import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { KIE_CLIENT } from '../src/ai/kie/kie.client';
import { KieTasksService } from '../src/ai/kie/kie-tasks.service';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { DreamImageService } from '../src/images/dream-image.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { fakeKie } from './fake-kie';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('dream image', () => {
  let app: INestApplication;
  let kie: ReturnType<typeof fakeKie>;
  let storage: MemoryStorage;
  let queue: ReturnType<typeof fakeQueue>;
  let events: Array<{ event: string; props: Record<string, unknown> }>;

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    kie = fakeKie();
    storage = new MemoryStorage();
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [KIE_CLIENT, kie],
        [OBJECT_STORAGE, storage],
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
      ],
    });
    events = [];
    app
      .get(AnalyticsService)
      .use({ capture: (_id, event, props) => events.push({ event, props }) });
  });
  afterEach(() => app.close());

  async function interpretedDream(text = 'I was flying over a frozen lake at sunrise.') {
    const session = await signedInUser(app);
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(session.auth)
      .send({ clientId: `client-${Math.random().toString(36).slice(2)}`, text })
      .expect(201);
    await app.get(InterpretationService).run(body.id, true);
    return { ...session, dreamId: body.id as string };
  }
  const images = () => app.get(DreamImageService);
  const finishLatest = async () => {
    const taskId = [...kie.tasks.keys()].at(-1)!;
    kie.succeed(taskId);
    await app.get(KieTasksService).poll(taskId);
    return taskId;
  };

  it('is queued after the interpretation, in the brand style, vertical', async () => {
    const { dreamId } = await interpretedDream();
    expect(queue.added.find((j) => j.queue === 'dream-image')).toMatchObject({
      name: 'generate',
      data: { dreamId },
    });
    await images().generate(dreamId);
    expect(kie.created[0]).toMatchObject({
      model: 'google/nano-banana',
      input: { image_size: '9:16', prompt: expect.stringContaining('No text or lettering') },
    });
    expect(await prisma.dreamImage.findFirst({ where: { dreamId } })).toMatchObject({
      version: 1,
      status: 'pending',
      provider: 'kie',
      providerTaskId: 'task-1',
    });
    // A retried job does not start a second generation.
    await images().generate(dreamId);
    expect(kie.created).toHaveLength(1);
  });

  it('lands in R2 in three widths and the dream shows it', async () => {
    const { user, auth, dreamId } = await interpretedDream();
    await images().generate(dreamId);
    await finishLatest();

    const prefix = `users/${user.id}/dreams/${dreamId}/`;
    expect((await storage.list(prefix)).sort()).toEqual(
      [`${prefix}image-v1-270.webp`, `${prefix}image-v1-540.webp`, `${prefix}image-v1.webp`].sort(),
    );
    const full = await sharp((await storage.get(`${prefix}image-v1.webp`))!).metadata();
    expect(full).toMatchObject({ format: 'webp', width: 1080, height: 1920 });
    expect((await sharp((await storage.get(`${prefix}image-v1-270.webp`))!).metadata()).width).toBe(
      270,
    );

    const { body } = await request(app.getHttpServer())
      .get(`/v1/dreams/${dreamId}`)
      .set(auth)
      .expect(200);
    expect(body.image).toEqual({
      status: 'ready',
      url: `https://media.test/${prefix}image-v1.webp`,
      previewUrl: `https://media.test/${prefix}image-v1-540.webp`,
      thumbnailUrl: `https://media.test/${prefix}image-v1-270.webp`,
      width: 1080,
      height: 1920,
      version: 1,
    });
    expect(queue.added.find((j) => j.name === 'image_ready')).toMatchObject({
      queue: 'push',
      data: { dreamId, type: 'image_ready' },
    });
    expect(events.find((e) => e.event === 'image_ready')?.props).toMatchObject({
      model: 'google/nano-banana',
      regeneration: false,
    });
    expect(await prisma.aiUsage.findFirst({ where: { kind: 'image' } })).toMatchObject({
      dreamId,
      success: true,
    });
  });

  it('a failed generation is shown as failed', async () => {
    const { auth, dreamId } = await interpretedDream();
    await images().generate(dreamId);
    kie.fail('task-1', '500', 'Server error');
    await app.get(KieTasksService).poll('task-1');
    const { body } = await request(app.getHttpServer())
      .get(`/v1/dreams/${dreamId}`)
      .set(auth)
      .expect(200);
    expect(body.image).toMatchObject({ status: 'failed', url: null });
    expect(events.find((e) => e.event === 'image_failed')?.props).toEqual({
      model: 'google/nano-banana',
      reason: '500',
    });
  });

  it('no image for a dream flagged for safety', async () => {
    const { dreamId } = await interpretedDream('I want to die, I dreamed about it again.');
    await images().generate(dreamId);
    expect(kie.created).toHaveLength(0);
  });

  it('keeps the two newest ready versions and removes older files', async () => {
    const { user, auth, dreamId } = await interpretedDream();
    for (let i = 0; i < 3; i++) {
      await images().generate(dreamId, { regeneration: i > 0 });
      await finishLatest();
    }
    const prefix = `users/${user.id}/dreams/${dreamId}/`;
    const files = await storage.list(prefix);
    expect(files.some((f) => f.includes('image-v1'))).toBe(false);
    expect(files.filter((f) => f.includes('image-v3'))).toHaveLength(3);
    expect(files.filter((f) => f.includes('image-v2'))).toHaveLength(3);
    const { body } = await request(app.getHttpServer())
      .get(`/v1/dreams/${dreamId}`)
      .set(auth)
      .expect(200);
    expect(body.image).toMatchObject({ status: 'ready', version: 3 });
    expect(
      events.filter((e) => e.event === 'image_ready').map((e) => e.props.regeneration),
    ).toEqual([false, true, true]);
  });
});
