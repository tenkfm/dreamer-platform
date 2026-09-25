import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { RateLimitDetailsSchema } from '@dreamer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AiLimitsService } from '../src/ai/limits/ai-limits.service';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const TEXT = 'I was walking through a forest of glass trees that rang like bells.';

describe('Daily AI limits', () => {
  let app: INestApplication;
  let queue: ReturnType<typeof fakeQueue>;
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    queue = fakeQueue();
    app = await createTestApp({ real: true, queue });
  });
  afterEach(() => app.close());

  const post = (auth: Record<string, string>, clientId: string) =>
    request(app.getHttpServer()).post('/v1/dreams').set(auth).send({ clientId, text: TEXT });

  it('refuses the interpretation over the daily limit with the reset time, and queues nothing', async () => {
    const { user, auth } = await signedInUser(app);
    await prisma.profile.update({
      where: { userId: user.id },
      data: { timezone: 'America/Los_Angeles' },
    });
    const limits = app.get(AiLimitsService);
    const max = limits.max('interpretations_per_day');
    for (let i = 0; i < max - 1; i++) await limits.consume(user.id, 'interpretations_per_day');

    await post(auth, 'client-last').expect(201);
    expect(queue.added).toHaveLength(1);

    const res = await post(auth, 'client-over').expect(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    const details = RateLimitDetailsSchema.parse(res.body.error.details);
    expect(details).toMatchObject({ limit: 'interpretations_per_day', max });
    expect(Number(res.headers['retry-after'])).toBe(details.retryAfterSec);
    // Midnight in Los Angeles is 07:00 or 08:00 UTC, depending on DST.
    expect(new Date(details.resetAt!).getUTCHours()).toBeOneOf([7, 8]);
    expect(queue.added).toHaveLength(1);
    expect(await prisma.dream.count({ where: { userId: user.id } })).toBe(1);
  });

  it('never counts a replayed POST, even at the limit', async () => {
    const { user, auth } = await signedInUser(app);
    await post(auth, 'client-1').expect(201);
    const limits = app.get(AiLimitsService);
    expect(await limits.used(user.id, 'interpretations_per_day')).toBe(1);
    await post(auth, 'client-1').expect(200);
    expect(await limits.used(user.id, 'interpretations_per_day')).toBe(1);

    for (let i = 1; i < limits.max('interpretations_per_day'); i++)
      await limits.consume(user.id, 'interpretations_per_day');
    await post(auth, 'client-1').expect(200);
  });

  it('keeps users apart and resets with the next local day', async () => {
    const anna = await signedInUser(app);
    const bob = await signedInUser(app);
    const limits = app.get(AiLimitsService);
    const today = new Date('2026-05-12T12:00:00Z');
    const max = limits.max('image_regen_per_day');
    for (let i = 0; i < max; i++) await limits.consume(anna.user.id, 'image_regen_per_day', today);
    await expect(limits.consume(anna.user.id, 'image_regen_per_day', today)).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
    await expect(
      limits.consume(bob.user.id, 'image_regen_per_day', today),
    ).resolves.toBeUndefined();
    const tomorrow = new Date('2026-05-13T00:30:00Z');
    await expect(
      limits.consume(anna.user.id, 'image_regen_per_day', tomorrow),
    ).resolves.toBeUndefined();
  });

  it('gives a unit back on refund', async () => {
    const { user } = await signedInUser(app);
    const limits = app.get(AiLimitsService);
    await limits.consume(user.id, 'tts_alt_per_day');
    await limits.refund(user.id, 'tts_alt_per_day');
    await limits.refund(user.id, 'tts_alt_per_day');
    expect(await limits.used(user.id, 'tts_alt_per_day')).toBe(0);
  });
});
