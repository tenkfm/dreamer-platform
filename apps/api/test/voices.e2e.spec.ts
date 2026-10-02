import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { ElevenLabsClient } from '../src/voice/elevenlabs.client';
import { silentMp3 } from '../src/voice/timings';
import { PREVIEW_TEXT, VoicesService } from '../src/voice/voices.service';
import { VOICES } from '../src/voice/voices';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('voices', () => {
  let app: INestApplication;
  let storage: MemoryStorage;
  const eleven = {
    configured: true,
    model: 'eleven_v4',
    fail: new Set<string>(),
    synthesize: vi.fn(async (_text: string, voiceId: string) => {
      if (eleven.fail.has(voiceId)) throw new Error('ElevenLabs HTTP 500');
      return { audio: silentMp3(4), alignment: null };
    }),
  };

  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    storage = new MemoryStorage();
    eleven.synthesize.mockClear();
    eleven.fail.clear();
    app = await createTestApp({
      real: true,
      queue: fakeQueue(),
      overrides: [
        [OBJECT_STORAGE, storage],
        [ElevenLabsClient, eleven],
      ],
    });
  });
  afterEach(() => app.close());

  it('lists the voices, the default first; a preview appears once the worker made it', async () => {
    const { auth } = await signedInUser(app);
    const before = await request(app.getHttpServer()).get('/v1/voices').set(auth).expect(200);
    expect(before.body.defaultVoiceId).toBe('eve');
    expect(before.body.items).toHaveLength(VOICES.length);
    expect(before.body.items[0]).toMatchObject({
      id: 'eve',
      name: 'Eve',
      gender: 'female',
      isDefault: true,
      previewUrl: null,
    });
    expect(new Set(before.body.items.map((v: { gender: string }) => v.gender))).toEqual(
      new Set(['male', 'female', 'neutral']),
    );

    expect(await app.get(VoicesService).makePreviews()).toBe(VOICES.length);
    expect(eleven.synthesize).toHaveBeenCalledWith(PREVIEW_TEXT, 'G4Wh6MqJNTzYtuAeMqv5');
    const after = await request(app.getHttpServer()).get('/v1/voices').set(auth).expect(200);
    expect(after.body.items[0].previewUrl).toMatch(/voices\/previews\/eve-[0-9a-f]{12}\.mp3/);

    await request(app.getHttpServer()).get('/v1/voices').expect(401);
  });

  it('makes each preview once; a failed one is tried again next time, stale ones go', async () => {
    const voices = app.get(VoicesService);
    eleven.fail.add('JBFqnCBsd6RMkjVDRZzb'); // George
    // An outdated preview of a voice still offered, and one of a voice taken out (Clint).
    await storage.put('voices/previews/eve-000000000000.mp3', Buffer.from('old'), 'audio/mpeg');
    await storage.put('voices/previews/clint-111111111111.mp3', Buffer.from('gone'), 'audio/mpeg');
    expect(await voices.makePreviews()).toBe(VOICES.length - 1);
    const keys = await storage.list('voices/previews/');
    expect(keys).toHaveLength(VOICES.length - 1);
    expect(
      keys.some((k) => k.includes('000000000000') || k.startsWith('voices/previews/clint')),
    ).toBe(false);

    eleven.fail.clear();
    expect(await voices.makePreviews()).toBe(1);
    expect(await voices.makePreviews()).toBe(0);
    expect(await prisma.aiUsage.count({ where: { kind: 'tts' } })).toBe(VOICES.length + 1);
  });

  it('the profile has the default voice until one is picked; an unknown voice is refused', async () => {
    const { user, auth } = await signedInUser(app);
    const me = () => request(app.getHttpServer()).get('/v1/me').set(auth);
    expect((await me().expect(200)).body.voice).toBe('eve');
    await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ voice: 'tessa' })
      .expect(200);
    expect((await me().expect(200)).body.voice).toBe('tessa');
    // A voice taken out of the catalog (Clint) reads as the default.
    await prisma.profile.update({ where: { userId: user.id }, data: { voice: 'clint' } });
    expect((await me().expect(200)).body.voice).toBe('eve');
    const bad = await request(app.getHttpServer())
      .patch('/v1/me')
      .set(auth)
      .send({ voice: 'clint' })
      .expect(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });
});
