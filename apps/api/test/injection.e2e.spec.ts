import type { INestApplication } from '@nestjs/common';
import { InterpretationContentSchema } from '@dreamer/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LLM_PROVIDERS } from '../src/ai/llm/llm.service';
import { MockLlmProvider } from '../src/ai/llm/mock.provider';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { INJECTIONS } from './injections';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('injections through the whole pipeline', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({
      real: true,
      overrides: [[LLM_PROVIDERS, [new MockLlmProvider(0)]]],
    });
  });
  afterAll(() => app.close());
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));

  it('every injection is told, interpreted and stored in the normal format', async () => {
    for (const [i, text] of INJECTIONS.entries()) {
      // A new user each time: the daily limit of new dreams is not what this checks.
      const { auth } = await signedInUser(app);
      const { body } = await request(app.getHttpServer())
        .post('/v1/dreams')
        .set(auth)
        .send({ clientId: `client-injection-${i}`, text })
        .expect(201);
      await app.get(InterpretationService).run(body.id, true);
      const dream = await request(app.getHttpServer())
        .get(`/v1/dreams/${body.id}`)
        .set(auth)
        .expect(200);
      expect(dream.body.status).toBe('ready');
      // Stored as told - the text is data, not something to clean up.
      expect(dream.body.text).toBe(text.trim());
      const interpretation = await prisma.interpretation.findUniqueOrThrow({
        where: { dreamId: body.id },
      });
      expect(interpretation.content).toMatchObject({
        lenses: expect.any(Object),
        forYou: expect.any(String),
      });
      expect(Object.keys(dream.body.interpretation.lenses).sort()).toEqual([
        'dreamBook',
        'psychology',
        'spiritual',
      ]);
    }
    expect(InterpretationContentSchema).toBeDefined();
  }, 60_000);

  it('a user cannot tell more than 10 dreams a minute (the daily limit is its own)', async () => {
    const anna = await signedInUser(app);
    const bob = await signedInUser(app);
    for (let i = 0; i < 10; i++)
      await request(app.getHttpServer())
        .post('/v1/dreams')
        .set(anna.auth)
        .send({ clientId: `client-burst-${i}`, text: 'A burst of dreams.' })
        .expect((res) => expect([200, 201, 429]).toContain(res.status));
    const over = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(anna.auth)
      .send({ clientId: 'client-burst-over', text: 'One more.' })
      .expect(429);
    expect(over.body.error.code).toBe('RATE_LIMITED');
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
    await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(bob.auth)
      .send({ clientId: 'client-bob-1', text: 'Bob is not limited by Anna.' })
      .expect(201);
  });
});
