import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AiLimitsService } from '../src/ai/limits/ai-limits.service';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { AnalyticsService } from '../src/analytics/analytics.service';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { DreamAudioService } from '../src/voice/dream-audio.service';
import { ElevenLabsClient } from '../src/voice/elevenlabs.client';
import { evenAlignment, silentMp3 } from '../src/voice/timings';
import { TtsProcessor } from '../src/voice/tts.processor';
import { TtsService } from '../src/voice/tts.service';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

/** ElevenLabs as the tests want it: answering, or failing. */
function fakeElevenLabs() {
  const fake = {
    configured: true,
    model: 'eleven_v4',
    fail: false,
    calls: 0,
    synthesize: vi.fn(async (text: string) => {
      fake.calls++;
      if (fake.fail) throw new Error('ElevenLabs HTTP 500');
      return { audio: silentMp3(6), alignment: evenAlignment(text, 6) };
    }),
  };
  return fake;
}

describe('dream audio', () => {
  let app: INestApplication;
  let storage: MemoryStorage;
  let queue: ReturnType<typeof fakeQueue>;
  let events: Array<{ event: string; props: Record<string, unknown> }>;
  let eleven: ReturnType<typeof fakeElevenLabs>;

  async function boot() {
    storage = new MemoryStorage();
    queue = fakeQueue();
    eleven = fakeElevenLabs();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [OBJECT_STORAGE, storage],
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
        [ElevenLabsClient, eleven],
      ],
    });
    events = [];
    app
      .get(AnalyticsService)
      .use({ capture: (_id, event, props) => events.push({ event, props }) });
  }
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    await boot();
  });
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

  /** One attempt of a tts job, as the worker would run it (3 attempts in all). */
  const attempt = (job: { name: string; data: unknown }, n = 1) =>
    app.get(TtsProcessor).handle({
      name: job.name,
      data: job.data,
      attemptsMade: n - 1,
      opts: { attempts: 3 },
    } as never);

  /** Runs the queued tts jobs, first attempt each. */
  async function runTts() {
    for (const job of queue.added.splice(0).filter((j) => j.queue === 'tts')) await attempt(job);
  }

  const audio = (
    auth: Record<string, string>,
    id: string,
    lens: string,
    method: 'get' | 'post' = 'get',
  ) => request(app.getHttpServer())[method](`/v1/dreams/${id}/audio?lens=${lens}`).set(auth);

  it('the main lens is voiced by ElevenLabs after the interpretation, then served from storage', async () => {
    const { user, auth, dreamId } = await interpretedDream();
    expect(queue.added.find((j) => j.queue === 'tts')).toMatchObject({
      name: 'lens',
      data: { dreamId, lens: 'psychology' },
    });

    // Before the worker ran: pending, not an error.
    expect((await audio(auth, dreamId, 'psychology').expect(200)).body).toMatchObject({
      status: 'pending',
    });

    await runTts();
    const { body } = await audio(auth, dreamId, 'psychology').expect(200);
    expect(body).toMatchObject({ lens: 'psychology', status: 'ready' });
    expect(body.url).toMatch(/audio-psychology-[0-9a-f]{12}\.mp3/);
    expect(body.durationSec).toBeGreaterThan(5);
    expect(body.wordTimings.length).toBeGreaterThan(30);
    expect(await storage.list(`users/${user.id}/dreams/${dreamId}/audio-`)).toHaveLength(1);
    expect(eleven.calls).toBe(1);
    expect(events.find((e) => e.event === 'audio_ready')?.props).toMatchObject({
      lens: 'psychology',
    });
    expect(await prisma.aiUsage.findFirst({ where: { kind: 'tts' } })).toMatchObject({
      dreamId,
      provider: 'elevenlabs',
      success: true,
    });

    // Listening again, or asking again, costs nothing.
    expect((await audio(auth, dreamId, 'psychology', 'post').expect(200)).body.status).toBe(
      'ready',
    );
    await runTts();
    expect(eleven.calls).toBe(1);
    const dream = await request(app.getHttpServer()).get(`/v1/dreams/${dreamId}`).set(auth);
    expect(dream.body.audio.psychology).toMatchObject({ status: 'ready' });
  });

  it('new dreams are read in the voice the user picked; a voiced dream keeps its voice', async () => {
    const { auth, dreamId } = await interpretedDream();
    await runTts();
    // The default voice (Eve) until the user picks one.
    expect(eleven.synthesize).toHaveBeenLastCalledWith(expect.any(String), 'G4Wh6MqJNTzYtuAeMqv5');

    const me = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ voice: 'george' })
      .expect(200);
    expect(me.body.voice).toBe('george');

    // The dream told before keeps Eve: asking for it again voices nothing.
    expect((await audio(auth, dreamId, 'psychology', 'post').expect(200)).body.status).toBe(
      'ready',
    );
    await runTts();
    expect(eleven.calls).toBe(1);

    // A new dream is read by George.
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-voice-george', text: 'A cat was reading a letter by the sea.' })
      .expect(201);
    await app.get(InterpretationService).run(body.id, true);
    await runTts();
    expect(eleven.synthesize).toHaveBeenLastCalledWith(expect.any(String), 'JBFqnCBsd6RMkjVDRZzb');
    expect(
      await prisma.dreamAudio.findFirst({ where: { dreamId: body.id }, select: { voiceId: true } }),
    ).toEqual({ voiceId: 'JBFqnCBsd6RMkjVDRZzb' });
  });

  it('a ready voice-over is final: a new model never voices the dream again', async () => {
    const { auth, dreamId } = await interpretedDream();
    await runTts();
    const first = (await audio(auth, dreamId, 'psychology').expect(200)).body.url;
    eleven.model = 'eleven_v5';
    expect((await audio(auth, dreamId, 'psychology', 'post').expect(200)).body.url).toBe(first);
    await app.get(DreamAudioService).prepare(dreamId, 'psychology');
    await runTts();
    expect(eleven.calls).toBe(1);
  });

  it('the request itself never waits for ElevenLabs - the worker voices it', async () => {
    const { auth, dreamId } = await interpretedDream();
    queue.added.splice(0);
    await audio(auth, dreamId, 'spiritual', 'post').expect(202);
    expect(eleven.calls).toBe(0);
    expect(queue.added.filter((j) => j.queue === 'tts')).toHaveLength(1);
    // Asked twice while pending: still one job.
    await audio(auth, dreamId, 'spiritual', 'post').expect(202);
    expect(queue.added.filter((j) => j.queue === 'tts')).toHaveLength(1);
  });

  it('a voice-over job for a dream deleted meanwhile ends quietly, no retries', async () => {
    const { auth, dreamId } = await interpretedDream();
    const job = queue.added.find((j) => j.queue === 'tts')!;
    await request(app.getHttpServer()).delete(`/v1/dreams/${dreamId}`).set(auth).expect(204);
    await expect(attempt(job)).resolves.toBeUndefined();
    expect(eleven.calls).toBe(0);
  });

  it('an alternative lens on request, within the daily limit', async () => {
    const { user, auth, dreamId } = await interpretedDream();
    await audio(auth, dreamId, 'spiritual').expect(404);

    const res = await audio(auth, dreamId, 'spiritual', 'post').expect(202);
    expect(res.body).toMatchObject({ lens: 'spiritual', status: 'pending', url: null });
    await runTts();
    expect((await audio(auth, dreamId, 'spiritual').expect(200)).body.status).toBe('ready');
    await audio(auth, dreamId, 'spiritual', 'post').expect(200);

    const limits = app.get(AiLimitsService);
    expect(await limits.used(user.id, 'tts_alt_per_day')).toBe(1);
    for (let i = 1; i < limits.max('tts_alt_per_day'); i++)
      await limits.consume(user.id, 'tts_alt_per_day');
    const over = await audio(auth, dreamId, 'dreamBook', 'post').expect(429);
    expect(over.body.error.details).toMatchObject({ limit: 'tts_alt_per_day' });
    // The main lens is never limited (already voiced here: 200).
    await audio(auth, dreamId, 'psychology', 'post').expect(200);
  });

  it('premium and the owner only', async () => {
    const { dreamId } = await interpretedDream();
    const stranger = await signedInUser(app);
    await audio(stranger.auth, dreamId, 'spiritual', 'post').expect(404);
    const free = await signedInUser(app, { premium: false });
    await audio(free.auth, dreamId, 'spiritual', 'post').expect(402);
  });

  it('ElevenLabs failing: retried, then failed - the app uses the system voice; asking again retries', async () => {
    const { auth, dreamId } = await interpretedDream();
    queue.added.splice(0);
    eleven.fail = true;
    await audio(auth, dreamId, 'spiritual', 'post').expect(202);
    const job = queue.added.find((j) => j.queue === 'tts')!;

    await expect(attempt(job, 1)).rejects.toThrow(/HTTP 500/);
    expect((await audio(auth, dreamId, 'spiritual').expect(200)).body.status).toBe('pending');
    await expect(attempt(job, 3)).rejects.toThrow(/HTTP 500/);
    const failed = await audio(auth, dreamId, 'spiritual').expect(200);
    expect(failed.body).toMatchObject({ status: 'failed', url: null });
    expect(events.find((e) => e.event === 'audio_failed')?.props).toEqual({
      lens: 'spiritual',
      reason: 'synthesis_failed',
    });
    expect(await prisma.aiUsage.count({ where: { kind: 'tts', success: false } })).toBe(2);

    eleven.fail = false;
    queue.added.splice(0);
    await audio(auth, dreamId, 'spiritual', 'post').expect(202);
    await runTts();
    expect((await audio(auth, dreamId, 'spiritual').expect(200)).body.status).toBe('ready');
  });

  it('without a voice: TTS_UNAVAILABLE - the app reads with the system voice', async () => {
    const { auth, dreamId } = await interpretedDream();
    vi.spyOn(app.get(TtsService), 'available', 'get').mockReturnValue(false);
    const res = await audio(auth, dreamId, 'spiritual', 'post').expect(503);
    expect(res.body.error.code).toBe('TTS_UNAVAILABLE');
    await audio(auth, dreamId, 'dreamBook').expect(503);
  });
});
