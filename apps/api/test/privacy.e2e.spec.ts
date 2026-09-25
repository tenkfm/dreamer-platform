import type { INestApplication } from '@nestjs/common';
import { DataExportSchema } from '@dreamer/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RetentionService } from '../src/account/retention.service';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE } from '../src/storage/object-storage';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const TEXT = 'I was walking through my grandmother’s garden and the roses were singing softly.';

describe('privacy', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({
      real: true,
      overrides: [
        [LLM_PROVIDERS, [new MockLlmProvider(0)]],
        [OBJECT_STORAGE, new MemoryStorage()],
      ],
    });
  });
  afterAll(() => app.close());
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));

  const server = () => app.getHttpServer();
  async function told(auth: Record<string, string>, clientId = 'client-private-1', text = TEXT) {
    const { body } = await request(server())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId, text })
      .expect(201);
    return body.id as string;
  }

  describe('dream texts and notes are encrypted at rest', () => {
    it('stores ciphertext, answers plaintext, and still finds it by search', async () => {
      const { auth } = await signedInUser(app);
      const id = await told(auth);
      await request(server())
        .patch(`/v1/dreams/${id}`)
        .set(auth)
        .send({ notes: 'Work stress, for sure.' })
        .expect(200);

      const row = await prisma.dream.findUniqueOrThrow({ where: { id } });
      expect(row.text).toMatch(/^v1:/);
      expect(row.text).not.toContain('garden');
      expect(row.notes).toMatch(/^v1:/);
      expect(row.notes).not.toContain('stress');

      const dream = await request(server()).get(`/v1/dreams/${id}`).set(auth).expect(200);
      expect(dream.body).toMatchObject({ text: TEXT, notes: 'Work stress, for sure.' });

      const found = await request(server()).get('/v1/dreams?q=rose').set(auth).expect(200);
      expect(found.body.items.map((d: { id: string }) => d.id)).toEqual([id]);
      expect(found.body.items[0].snippet).toContain('**roses**');

      // Interpreting reads the plaintext and keeps the text encrypted.
      await app.get(InterpretationService).run(id, true);
      expect((await prisma.dream.findUniqueOrThrow({ where: { id } })).text).toMatch(/^v1:/);
      expect(
        (await request(server()).get('/v1/dreams?q=singing').set(auth).expect(200)).body.items,
      ).toHaveLength(1);
    });

    it('still reads a dream written before encryption', async () => {
      const { user, auth } = await signedInUser(app);
      const legacy = await prisma.dream.create({
        data: {
          userId: user.id,
          clientId: 'legacy-1',
          text: 'An old plain dream.',
          notes: 'old notes',
        },
      });
      const dream = await request(server()).get(`/v1/dreams/${legacy.id}`).set(auth).expect(200);
      expect(dream.body).toMatchObject({ text: 'An old plain dream.', notes: 'old notes' });
    });
  });

  describe('GET /v1/me/export', () => {
    it('hands over everything about the person, and only them', async () => {
      const { user, auth } = await signedInUser(app, { email: 'anna@example.com', name: 'Anna' });
      const id = await told(auth);
      await request(server())
        .patch(`/v1/dreams/${id}`)
        .set(auth)
        .send({ notes: 'My note' })
        .expect(200);
      await app.get(InterpretationService).run(id, true);
      await request(server())
        .post('/v1/devices')
        .set(auth)
        .send({ token: 'ab'.repeat(32), environment: 'production' })
        .expect(204);
      const other = await signedInUser(app);
      await told(other.auth, 'client-other-1', 'Someone else entirely.');

      const res = await request(server()).get('/v1/me/export').set(auth).expect(200);
      expect(res.headers['content-disposition']).toMatch(
        /attachment; filename="dreamer-export-\d{4}-\d{2}-\d{2}\.json"/,
      );
      expect(res.headers['cache-control']).toBe('no-store');
      const data = DataExportSchema.parse(res.body);
      expect(data.account).toMatchObject({
        id: user.id,
        email: 'anna@example.com',
        signInMethods: [],
      });
      expect(data.profile.name).toBe('Anna');
      expect(data.subscription?.status).toBe('active');
      expect(data.devices).toEqual([
        expect.objectContaining({ tokenEnding: 'ababab', environment: 'production' }),
      ]);
      expect(data.dreams).toHaveLength(1);
      expect(data.dreams[0]).toMatchObject({
        id,
        text: TEXT,
        notes: 'My note',
        interpretation: { safetyFlag: false },
      });
      expect(data.dreams[0]!.interpretation!.symbols).toHaveLength(3);
      expect(data.aiUsage).toEqual(
        expect.arrayContaining([expect.objectContaining({ kind: 'interpret' })]),
      );
      expect(JSON.stringify(data)).not.toContain('Someone else entirely');
    });

    it('at most three an hour', async () => {
      const { auth } = await signedInUser(app);
      for (let i = 0; i < 3; i++)
        await request(server()).get('/v1/me/export').set(auth).expect(200);
      await request(server()).get('/v1/me/export').set(auth).expect(429);
    });
  });

  it('the retention sweep removes old operational records and keeps recent ones', async () => {
    const { user } = await signedInUser(app);
    const old = new Date(Date.now() - 800 * 86_400_000);
    await prisma.magicLinkToken.createMany({
      data: [
        { email: 'a@example.com', tokenHash: 'old', expiresAt: old, createdAt: old },
        { email: 'a@example.com', tokenHash: 'new', expiresAt: new Date(Date.now() + 900_000) },
      ],
    });
    await prisma.aiUsage.createMany({
      data: [
        {
          userId: user.id,
          kind: 'interpret',
          provider: 'kie',
          model: 'm',
          latencyMs: 1,
          success: true,
          createdAt: old,
        },
        {
          userId: user.id,
          kind: 'interpret',
          provider: 'kie',
          model: 'm',
          latencyMs: 1,
          success: true,
        },
      ],
    });
    await prisma.adminAuditLog.create({
      data: { admin: 'a', action: 'dream_text_viewed', target: 'x', createdAt: old },
    });

    const removed = await app.get(RetentionService).sweep();
    expect(removed).toMatchObject({ magicLinkTokens: 1, aiUsage: 1, adminAuditLog: 1 });
    expect(await prisma.magicLinkToken.count()).toBe(1);
    expect(await prisma.aiUsage.count()).toBe(1);
  });
});
