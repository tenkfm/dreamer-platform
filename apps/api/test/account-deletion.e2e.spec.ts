import type { INestApplication } from '@nestjs/common';
import type { Job } from 'bullmq';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CleanupProcessor } from '../src/account/cleanup.processor';
import { AppleAuthClient } from '../src/auth/apple/apple-auth.client';
import { EncryptionService } from '../src/crypto/encryption.service';
import { PostHogAdminClient } from '../src/integrations/posthog-admin.client';
import { RevenueCatClient } from '../src/integrations/revenuecat.client';
import { MemoryStorage } from '../src/storage/memory.storage';
import { OBJECT_STORAGE, storageKeys } from '../src/storage/object-storage';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';

const prisma = testPrisma();

/** A user who has used every part of the product. */
async function populate(app: INestApplication, email: string, storage: MemoryStorage) {
  const session = await signedInUser(app, { email, name: 'Someone', premium: false });
  const userId = session.user.id;
  await prisma.authIdentity.create({
    data: {
      userId,
      provider: 'apple',
      subject: `sub-${email}`,
      appleRefreshTokenEnc: app.get(EncryptionService).encrypt(`apple-refresh-${email}`),
    },
  });
  await prisma.subscription.create({ data: { userId, status: 'active', plan: 'yearly' } });
  await prisma.deviceToken.create({ data: { userId, token: `${email.length}`.padEnd(64, 'a') } });
  const dream = await prisma.dream.create({
    data: {
      userId,
      clientId: `c-${email}`,
      text: 'I was flying',
      interpretation: {
        create: { schemaVersion: 1, promptVersion: 'v1', provider: 'kie', model: 'm', content: {} },
      },
      symbols: {
        create: {
          position: 0,
          name: 'Flying',
          meaning: 'Freedom',
          icon: 'bird',
          keyword: 'flying',
        },
      },
      images: {
        create: {
          provider: 'kie',
          model: 'm',
          prompt: 'p',
          r2Key: storageKeys.dreamImage(userId, 'd', 1),
        },
      },
      audio: { create: { lens: 'psychology', provider: 'kie', textHash: 'h' } },
    },
  });
  await prisma.aiUsage.create({
    data: {
      userId,
      dreamId: dream.id,
      kind: 'interpret',
      provider: 'kie',
      model: 'm',
      latencyMs: 1,
      success: true,
    },
  });
  await storage.put(storageKeys.dreamImage(userId, dream.id, 1), Buffer.from('img'), 'image/webp');
  await storage.put(
    storageKeys.dreamAudio(userId, dream.id, 'psychology', 'hash'),
    Buffer.from('mp3'),
    'audio/mpeg',
  );
  await storage.put(storageKeys.recording(userId, 'rec', 'm4a'), Buffer.from('m4a'), 'audio/mp4');
  return { ...session, dreamId: dream.id };
}

async function rowsOf(userId: string) {
  const counts = await Promise.all([
    prisma.user.count({ where: { id: userId } }),
    prisma.profile.count({ where: { userId } }),
    prisma.authIdentity.count({ where: { userId } }),
    prisma.refreshToken.count({ where: { userId } }),
    prisma.subscription.count({ where: { userId } }),
    prisma.deviceToken.count({ where: { userId } }),
    prisma.dream.count({ where: { userId } }),
    prisma.aiUsage.count({ where: { userId } }),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

describe('DELETE /v1/me', () => {
  let app: INestApplication;
  let storage: MemoryStorage;
  let queue: ReturnType<typeof fakeQueue>;
  const apple = { configured: true, revoke: vi.fn(async () => true), exchangeCode: vi.fn() };
  const revenuecat = { deleteSubscriber: vi.fn(async () => 'done' as const) };
  const posthog = { deletePerson: vi.fn(async () => 'done' as const) };

  beforeEach(async () => {
    await resetDatabase(prisma);
    vi.clearAllMocks();
    storage = new MemoryStorage();
    queue = fakeQueue();
    app = await createTestApp({
      real: true,
      queue,
      overrides: [
        [OBJECT_STORAGE, storage],
        [AppleAuthClient, apple],
        [RevenueCatClient, revenuecat],
        [PostHogAdminClient, posthog],
      ],
    });
  });
  afterEach(() => app.close());

  const runCleanup = async () => {
    const job = queue.added.find((j) => j.name === 'account-deletion');
    return app.get(CleanupProcessor).handle({ name: job!.name, data: job!.data } as Job);
  };

  it('leaves no row and no file of the user, and touches nobody else', async () => {
    const anna = await populate(app, 'anna@example.com', storage);
    const bob = await populate(app, 'bob@example.com', storage);
    const bobRows = await rowsOf(bob.user.id);

    await request(app.getHttpServer()).delete('/v1/me').set(anna.auth).expect(204);

    expect(await rowsOf(anna.user.id)).toBe(0);
    expect(await rowsOf(bob.user.id)).toBe(bobRows);
    // Cost history stays, anonymous.
    expect(await prisma.aiUsage.count({ where: { userId: null } })).toBe(1);

    await runCleanup();
    expect(await storage.list(storageKeys.userPrefix(anna.user.id))).toEqual([]);
    expect(await storage.list(storageKeys.recordingPrefix(anna.user.id))).toEqual([]);
    expect(await storage.list(storageKeys.userPrefix(bob.user.id))).toHaveLength(2);
    expect(await storage.list(storageKeys.recordingPrefix(bob.user.id))).toHaveLength(1);

    expect(apple.revoke).toHaveBeenCalledWith('apple-refresh-anna@example.com');
    expect(revenuecat.deleteSubscriber).toHaveBeenCalledWith(anna.user.id);
    expect(posthog.deletePerson).toHaveBeenCalledWith(anna.user.id);

    const journal = await prisma.accountDeletion.findFirstOrThrow();
    expect(journal.completedAt).not.toBeNull();
    expect(journal.steps).toEqual({
      storage: 'done',
      apple: 'done',
      revenuecat: 'done',
      posthog: 'done',
    });
    // No personal data in the journal: not even the plain id.
    expect(JSON.stringify(journal)).not.toContain(anna.user.id);
    expect(JSON.stringify(journal)).not.toContain('anna');
  });

  it('signs the deleted account out at once', async () => {
    const anna = await populate(app, 'anna@example.com', storage);
    await request(app.getHttpServer()).delete('/v1/me').set(anna.auth).expect(204);
    await request(app.getHttpServer()).get('/v1/me').set(anna.auth).expect(401);
    await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: anna.tokens.refreshToken })
      .expect(401);
  });

  it('retries a failed step without repeating the finished ones', async () => {
    const anna = await populate(app, 'anna@example.com', storage);
    await request(app.getHttpServer()).delete('/v1/me').set(anna.auth).expect(204);
    revenuecat.deleteSubscriber.mockRejectedValueOnce(new Error('RevenueCat down'));

    await expect(runCleanup()).rejects.toThrow(/incomplete: revenuecat/);
    let journal = await prisma.accountDeletion.findFirstOrThrow();
    expect(journal.completedAt).toBeNull();
    expect(journal.steps).toMatchObject({
      storage: 'done',
      apple: 'done',
      revenuecat: expect.stringMatching(/^failed/),
    });

    await runCleanup();
    journal = await prisma.accountDeletion.findFirstOrThrow();
    expect(journal.completedAt).not.toBeNull();
    expect(apple.revoke).toHaveBeenCalledTimes(1);
    expect(revenuecat.deleteSubscriber).toHaveBeenCalledTimes(2);
  });

  it('enqueues the cleanup with retries and a stable job id', async () => {
    const anna = await populate(app, 'anna@example.com', storage);
    await request(app.getHttpServer()).delete('/v1/me').set(anna.auth).expect(204);
    expect(queue.added).toHaveLength(1);
    expect(queue.added[0]).toMatchObject({
      queue: 'cleanup',
      name: 'account-deletion',
      options: { attempts: 10 },
    });
    // The Apple token travels encrypted.
    expect(JSON.stringify(queue.added[0]?.data)).not.toContain('apple-refresh-');
  });
});
