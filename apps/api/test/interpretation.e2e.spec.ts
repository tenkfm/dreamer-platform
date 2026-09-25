import type { INestApplication } from '@nestjs/common';
import { DreamDetailSchema, type DreamEvent } from '@dreamer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { LlmError, type LlmProvider } from '../src/ai/llm/llm.types';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { DreamEventsService } from '../src/dreams/dream-events.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { RedisService } from '../src/redis/redis.service';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const TEXT =
  'I was back in my grandmother’s house, but the hallway kept getting longer. Every door opened onto another staircase going down.';

const failing: LlmProvider = {
  name: 'kie',
  model: 'gemini',
  async structured() {
    throw new LlmError('timeout', 'timed out');
  },
  async stream() {
    throw new LlmError('timeout', 'timed out');
  },
};

describe('dreams and the interpret queue', () => {
  let app: INestApplication;
  let queue: ReturnType<typeof fakeQueue>;
  let providers: LlmProvider[];

  const boot = async (list: LlmProvider[]) => {
    providers = list;
    queue = fakeQueue();
    app = await createTestApp({ real: true, queue, overrides: [[LLM_PROVIDERS, providers]] });
  };

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
  });
  afterEach(() => app?.close());

  const create = (auth: Record<string, string>, body: object) =>
    request(app.getHttpServer()).post('/v1/dreams').set(auth).send(body);

  it('creates a dream once per clientId and queues one interpretation', async () => {
    await boot([new MockLlmProvider(0)]);
    const { auth } = await signedInUser(app);
    const body = {
      clientId: 'client-0001',
      text: TEXT,
      details: {
        emotions: ['anxiety', 'confusion'],
        recurrence: 'sometimes',
        someoneSpecific: true,
      },
    };
    const first = await create(auth, body).expect(201);
    expect(DreamDetailSchema.parse(first.body)).toMatchObject({
      status: 'analyzing',
      analysisStep: 0,
      interpretation: null,
      emotions: ['anxiety', 'confusion'],
    });
    const again = await create(auth, body).expect(200);
    expect(again.body.id).toBe(first.body.id);
    expect(queue.added).toEqual([
      expect.objectContaining({
        queue: 'interpret',
        data: { dreamId: first.body.id },
        options: { jobId: `interpret.${first.body.id}.1` },
      }),
    ]);
  });

  it('keeps dreams private', async () => {
    await boot([new MockLlmProvider(0)]);
    const anna = await signedInUser(app);
    const bob = await signedInUser(app);
    const dream = await create(anna.auth, { clientId: 'client-0002', text: TEXT }).expect(201);
    await request(app.getHttpServer()).get(`/v1/dreams/${dream.body.id}`).set(bob.auth).expect(404);
    await request(app.getHttpServer()).get('/v1/dreams/not-a-uuid').set(anna.auth).expect(404);
  });

  it('interprets through the four steps, streams the main lens and queues what follows', async () => {
    await boot([new MockLlmProvider(0)]);
    const { auth, user } = await signedInUser(app);
    await prisma.profile.update({
      where: { userId: user.id },
      data: { preferredLens: 'spiritual' },
    });
    const { body } = await create(auth, { clientId: 'client-0003', text: TEXT }).expect(201);

    const events: DreamEvent[] = [];
    const stop = await app.get(DreamEventsService).subscribe(body.id, (e) => events.push(e));
    await app.get(InterpretationService).run(body.id, true);
    await new Promise((r) => setTimeout(r, 100));
    await stop();

    const dream = await request(app.getHttpServer())
      .get(`/v1/dreams/${body.id}`)
      .set(auth)
      .expect(200);
    const detail = DreamDetailSchema.parse(dream.body);
    expect(detail).toMatchObject({
      status: 'ready',
      analysisStep: 4,
      mainLens: 'spiritual',
      errorCode: null,
    });
    expect(detail.title).toBeTruthy();
    expect(detail.interpretation?.symbols).toHaveLength(3);
    expect(detail.interpretation?.symbols.map((s) => s.keyword)).toContain('stairs');

    const stored = await prisma.interpretation.findUniqueOrThrow({ where: { dreamId: body.id } });
    expect(stored).toMatchObject({
      promptVersion: 'interpret/v1',
      provider: 'mock',
      schemaVersion: 1,
      safetyFlag: false,
    });

    const steps = events
      .filter((e) => e.type === 'step')
      .map((e) => (e as { analysisStep: number }).analysisStep);
    expect(steps[0]).toBe(1);
    expect(steps.at(-1)).toBe(4);
    const streamed = events
      .filter((e) => e.type === 'text')
      .map((e) => (e as { delta: string }).delta)
      .join('')
      .trim();
    expect(streamed.length).toBeGreaterThan(50);
    // What was streamed is what stays as the main lens.
    expect(detail.interpretation?.lenses.spiritual).toBe(streamed);
    expect(events.at(-1)).toMatchObject({ type: 'ready', dream: { id: body.id, status: 'ready' } });

    expect(queue.added.map((j) => [j.queue, j.name])).toEqual([
      ['interpret', 'interpret'],
      ['dream-image', 'generate'],
      ['tts', 'lens'],
      ['push', 'interpretation_ready'],
    ]);
    expect(queue.added[2]?.data).toEqual({ dreamId: body.id, lens: 'spiritual' });
    expect(await prisma.aiUsage.count({ where: { dreamId: body.id, success: true } })).toBe(2);
  });

  it('flags a crisis dream and does not illustrate or voice it', async () => {
    await boot([new MockLlmProvider(0)]);
    const { auth } = await signedInUser(app);
    const { body } = await create(auth, {
      clientId: 'client-0004',
      text: "I dreamed I didn't want to wake up anymore, and I still feel that way.",
    }).expect(201);
    await app.get(InterpretationService).run(body.id, true);
    const detail = (await request(app.getHttpServer()).get(`/v1/dreams/${body.id}`).set(auth)).body;
    expect(detail.interpretation.safetyFlag).toBe(true);
    expect(queue.added.map((j) => j.queue)).toEqual(['interpret', 'push']);
  });

  it('fails only on the last attempt, with a code and a working retry', async () => {
    await boot([failing]);
    const { auth } = await signedInUser(app);
    const { body } = await create(auth, { clientId: 'client-0005', text: TEXT }).expect(201);
    const service = app.get(InterpretationService);

    await expect(service.run(body.id, false)).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE',
    });
    expect(
      (await request(app.getHttpServer()).get(`/v1/dreams/${body.id}/status`).set(auth)).body
        .status,
    ).toBe('analyzing');

    await expect(service.run(body.id, true)).rejects.toThrow();
    const status = await request(app.getHttpServer())
      .get(`/v1/dreams/${body.id}/status`)
      .set(auth)
      .expect(200);
    expect(status.body).toMatchObject({ status: 'failed', errorCode: 'PROVIDER_UNAVAILABLE' });

    providers.splice(0, providers.length, new MockLlmProvider(0));
    const retried = await request(app.getHttpServer())
      .post(`/v1/dreams/${body.id}/retry`)
      .set(auth)
      .expect(202);
    expect(retried.body).toMatchObject({ status: 'analyzing', analysisStep: 0, errorCode: null });
    expect(queue.added.at(-1)).toMatchObject({ queue: 'interpret', data: { dreamId: body.id } });
    await service.run(body.id, true);
    expect(
      (await request(app.getHttpServer()).get(`/v1/dreams/${body.id}/status`).set(auth)).body
        .status,
    ).toBe('ready');

    await request(app.getHttpServer()).post(`/v1/dreams/${body.id}/retry`).set(auth).expect(409);
  });

  it('does not process the same dream twice at once', async () => {
    await boot([new MockLlmProvider(0)]);
    const { auth } = await signedInUser(app);
    const { body } = await create(auth, { clientId: 'client-0006', text: TEXT }).expect(201);
    await app.get(RedisService).client.set(`lock:interpret:${body.id}`, '1', 'PX', 5000);
    await app.get(InterpretationService).run(body.id, true);
    expect((await prisma.dream.findUniqueOrThrow({ where: { id: body.id } })).status).toBe(
      'analyzing',
    );
  });
});
