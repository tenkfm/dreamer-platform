import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KIE_CLIENT, MOCK_TRANSCRIPT } from '../src/ai/kie/kie.client';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { fakeKie } from './fake-kie';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('server-side speech-to-text fallback', () => {
  let app: INestApplication;
  let storage: MemoryStorage;

  async function boot(overrides: Array<[unknown, unknown]> = []) {
    storage = new MemoryStorage();
    app = await createTestApp({ real: true, overrides: [[OBJECT_STORAGE, storage], ...overrides] });
  }
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));
  afterEach(() => app.close());

  const server = () => app.getHttpServer();
  const uploadUrl = (auth: Record<string, string>, body: object) =>
    request(server()).post('/v1/recordings/upload-url').set(auth).send(body);
  const transcribe = (auth: Record<string, string>, id: string) =>
    request(server()).post(`/v1/recordings/${id}/transcribe`).set(auth);

  /** What the app does with the presigned URL: PUT the file. */
  async function upload(userId: string, auth: Record<string, string>) {
    const { body } = await uploadUrl(auth, { contentType: 'audio/m4a', sizeBytes: 480_000 }).expect(
      201,
    );
    const key = `users/${userId}/recordings/${body.recordingId}.m4a`;
    await storage.put(key, Buffer.alloc(480_000), 'audio/m4a');
    return { recordingId: body.recordingId as string, key, uploadUrl: body.uploadUrl as string };
  }

  describe('with the local mock recognizer', () => {
    beforeEach(() => boot());

    it('presigns an upload under the user’s folder, then transcribes and deletes the audio', async () => {
      const { user, auth } = await signedInUser(app);
      const { recordingId, key, uploadUrl: url } = await upload(user.id, auth);
      expect(url).toContain(key);

      const res = await transcribe(auth, recordingId).expect(200);
      expect(res.body).toEqual({ recordingId, text: MOCK_TRANSCRIPT });
      expect(await storage.get(key)).toBeNull();
      expect(await prisma.aiUsage.findFirst({ where: { kind: 'stt' } })).toMatchObject({
        userId: user.id,
        success: true,
      });
      // Heard once: the audio is gone, so a second call has nothing to read.
      await transcribe(auth, recordingId).expect(404);
    });

    it('refuses what it will not take: other types, too large, someone else’s file', async () => {
      const { user, auth } = await signedInUser(app);
      await uploadUrl(auth, { contentType: 'video/mp4', sizeBytes: 1000 }).expect(400);
      await uploadUrl(auth, { contentType: 'audio/m4a', sizeBytes: 21 * 1024 * 1024 }).expect(400);

      const { recordingId, key } = await upload(user.id, auth);
      const stranger = await signedInUser(app);
      await transcribe(stranger.auth, recordingId).expect(404);
      expect(await storage.get(key)).not.toBeNull();
      await transcribe(auth, 'not-a-uuid').expect(404);
    });
  });

  describe('when recognition fails', () => {
    beforeEach(async () => {
      const kie = Object.assign(fakeKie(), { mock: true });
      const create = kie.createTask.bind(kie);
      kie.createTask = async (model, input, callBackUrl) => {
        const id = await create(model, input, callBackUrl);
        kie.fail(id, '422', 'Unsupported audio');
        return id;
      };
      await boot([[KIE_CLIENT, kie]]);
    });

    it('answers PROVIDER_UNAVAILABLE and still deletes the audio', async () => {
      const { user, auth } = await signedInUser(app);
      const { recordingId, key } = await upload(user.id, auth);
      const res = await transcribe(auth, recordingId);
      expect(res.body.error.code).toBe('PROVIDER_UNAVAILABLE');
      expect(await storage.get(key)).toBeNull();
      expect(await prisma.aiUsage.findFirst({ where: { kind: 'stt' } })).toMatchObject({
        success: false,
        errorCode: '422',
      });
    });
  });
});
