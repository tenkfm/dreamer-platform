import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KIE_CLIENT } from '../src/ai/kie/kie.client';
import { KieTasksService } from '../src/ai/kie/kie-tasks.service';
import { AiLimitsService } from '../src/ai/limits/ai-limits.service';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { DreamAudioService } from '../src/voice/dream-audio.service';
import { TtsProcessor } from '../src/voice/tts.processor';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { fakeKie } from './fake-kie';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('dream audio', () => {
  let app: INestApplication;
  let storage: MemoryStorage;
  let queue: ReturnType<typeof fakeQueue>;
  let events: Array<{ event: string; props: Record<string, unknown> }>;

  async function boot(overrides: Array<[unknown, unknown]> = []) {
    storage = new MemoryStorage();
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [OBJECT_STORAGE, storage],
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
        ...overrides,
      ],
    });
    events = [];
    app
      .get(AnalyticsService)
      .use({ capture: (_id, event, props) => events.push({ event, props }) });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app.close());

  async function interpretedDream() {
    const session = await signedInUser(app);
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(session.auth)
      .send({
        clientId: `client-${Math.random().toString(36).slice(2)}`,
        text: 'I was flying over a frozen lake at sunrise.',
      })
      .expect(201);
    await app.get(InterpretationService).run(body.id, true);
    return { ...session, dreamId: body.id as string };
  }

  /** Runs what the worker would: the queued kie.ai checks. */
  async function runPolls() {
    for (const job of queue.added.splice(0).filter((j) => j.name === 'kie-poll'))
      await app.get(KieTasksService).poll((job.data as { taskId: string }).taskId);
  }

  const audio = (
    auth: Record<string, string>,
    id: string,
    lens: string,
    method: 'get' | 'post' = 'get',
  ) => request(app.getHttpServer())[method](`/v1/dreams/${id}/audio?lens=${lens}`).set(auth);

  describe('with the mock voice', () => {
    beforeEach(() => boot());

    it('the main lens is voiced after the interpretation, then served from R2', async () => {
      const { user, auth, dreamId } = await interpretedDream();
      expect(queue.added.find((j) => j.queue === 'tts')).toMatchObject({
        name: 'lens',
        data: { dreamId, lens: 'psychology' },
      });

      // Before the worker ran: pending, not an error.
      const before = await audio(auth, dreamId, 'psychology').expect(200);
      expect(before.body).toMatchObject({ status: 'pending' });

      await app.get(DreamAudioService).prepare(dreamId, 'psychology');
      await runPolls();

      const { body } = await audio(auth, dreamId, 'psychology').expect(200);
      expect(body).toMatchObject({
        lens: 'psychology',
        status: 'ready',
        url: expect.stringMatching(/audio-psychology-[0-9a-f]{12}\.mp3$/),
      });
      expect(body.durationSec).toBeGreaterThan(5);
      expect(body.wordTimings.length).toBeGreaterThan(30);
      expect(await storage.list(`users/${user.id}/dreams/${dreamId}/audio-`)).toHaveLength(1);
      expect(events.find((e) => e.event === 'audio_ready')?.props).toMatchObject({
        lens: 'psychology',
        usedFallback: false,
      });
      expect(await prisma.aiUsage.findFirst({ where: { kind: 'tts' } })).toMatchObject({
        dreamId,
        success: true,
      });

      // Listening again, or asking again, costs nothing.
      const again = await audio(auth, dreamId, 'psychology', 'post').expect(200);
      expect(again.body.status).toBe('ready');
      expect(await prisma.kieTask.count({ where: { kind: 'tts' } })).toBe(1);
      const dream = await request(app.getHttpServer())
        .get(`/v1/dreams/${dreamId}`)
        .set(auth)
        .expect(200);
      expect(dream.body.audio.psychology).toMatchObject({ status: 'ready' });
    });

    it('a voice-over job for a dream deleted meanwhile ends quietly, no retries', async () => {
      const { auth, dreamId } = await interpretedDream();
      const job = queue.added.find((j) => j.queue === 'tts')!;
      await request(app.getHttpServer()).delete(`/v1/dreams/${dreamId}`).set(auth).expect(204);
      await expect(
        app.get(TtsProcessor).handle({
          name: job.name,
          data: job.data,
          attemptsMade: 0,
          opts: { attempts: 3 },
        } as never),
      ).resolves.toBeUndefined();
      expect(await prisma.kieTask.count({ where: { kind: 'tts' } })).toBe(0);
    });

    it('an alternative lens on request, within the daily limit', async () => {
      const { user, auth, dreamId } = await interpretedDream();
      await audio(auth, dreamId, 'spiritual').expect(404);

      const res = await audio(auth, dreamId, 'spiritual', 'post').expect(202);
      expect(res.body).toMatchObject({ lens: 'spiritual', status: 'pending', url: null });
      await runPolls();
      expect((await audio(auth, dreamId, 'spiritual').expect(200)).body.status).toBe('ready');
      await audio(auth, dreamId, 'spiritual', 'post').expect(200);

      const limits = app.get(AiLimitsService);
      expect(await limits.used(user.id, 'tts_alt_per_day')).toBe(1);
      for (let i = 1; i < limits.max('tts_alt_per_day'); i++)
        await limits.consume(user.id, 'tts_alt_per_day');
      const over = await audio(auth, dreamId, 'dreamBook', 'post').expect(429);
      expect(over.body.error.details).toMatchObject({ limit: 'tts_alt_per_day' });
      // The main lens is never limited.
      await audio(auth, dreamId, 'psychology', 'post').expect(202);
    });

    it('premium and the owner only', async () => {
      const { dreamId } = await interpretedDream();
      const stranger = await signedInUser(app);
      await audio(stranger.auth, dreamId, 'spiritual', 'post').expect(404);
      const free = await signedInUser(app, { premium: false });
      await audio(free.auth, dreamId, 'spiritual', 'post').expect(402);
    });
  });

  describe('when kie.ai fails and there is no fallback key', () => {
    let kie: ReturnType<typeof fakeKie>;
    beforeEach(async () => {
      // Counts as the local voice (no key needed), but its tasks end as the test says.
      kie = Object.assign(fakeKie(), { mock: true });
      await boot([[KIE_CLIENT, kie]]);
    });

    it('the lens fails, the app reads it with the system voice, a new request tries again', async () => {
      const { auth, dreamId } = await interpretedDream();
      await audio(auth, dreamId, 'spiritual', 'post').expect(202);
      const taskId = [...kie.tasks.keys()].at(-1)!;
      kie.fail(taskId, '500', 'Internal error');
      await app.get(KieTasksService).poll(taskId);

      const failed = await audio(auth, dreamId, 'spiritual').expect(200);
      expect(failed.body).toMatchObject({ status: 'failed', url: null });
      expect(events.find((e) => e.event === 'audio_failed')?.props).toEqual({
        lens: 'spiritual',
        reason: '500',
      });

      await audio(auth, dreamId, 'spiritual', 'post').expect(202);
      expect(kie.created).toHaveLength(2);
    });
  });

  describe('without any voice configured', () => {
    beforeEach(() => boot([[KIE_CLIENT, fakeKie()]]));

    it('answers TTS_UNAVAILABLE - the app reads with the system voice', async () => {
      const { auth, dreamId } = await interpretedDream();
      const res = await audio(auth, dreamId, 'spiritual', 'post').expect(503);
      expect(res.body.error.code).toBe('TTS_UNAVAILABLE');
      await audio(auth, dreamId, 'psychology').expect(503);
    });
  });
});
