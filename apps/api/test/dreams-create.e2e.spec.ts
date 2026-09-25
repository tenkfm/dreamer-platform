import type { INestApplication } from '@nestjs/common';
import { INPUT_LIMITS } from '@dreamer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, fakeQueue } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('POST /v1/dreams', () => {
  let app: INestApplication;
  let queue: ReturnType<typeof fakeQueue>;
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    queue = fakeQueue();
    app = await createTestApp({ real: true, queue });
  });
  afterEach(() => app.close());

  const post = (auth: Record<string, string>, body: object) =>
    request(app.getHttpServer()).post('/v1/dreams').set(auth).send(body);

  it('stores the details and the offline capture time, and answers the Analysis state', async () => {
    const { auth } = await signedInUser(app);
    const res = await post(auth, {
      clientId: '3f1c2b9e-7a44-4c1d-9b0e-1a2b3c4d5e6f',
      text: '  I was back in my grandmother’s house.  ',
      details: {
        emotions: ['anxiety', 'confusion'],
        recurrence: 'sometimes',
        someoneSpecific: true,
      },
      recordedAt: '2026-09-24T05:40:00.000Z',
    }).expect(201);
    expect(res.body).toMatchObject({
      status: 'analyzing',
      analysisStep: 0,
      text: 'I was back in my grandmother’s house.',
      emotions: ['anxiety', 'confusion'],
      recurrence: 'sometimes',
      someoneSpecific: true,
      recordedAt: '2026-09-24T05:40:00.000Z',
      interpretation: null,
      image: null,
    });
    const row = await prisma.dream.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.recordedAt?.toISOString()).toBe('2026-09-24T05:40:00.000Z');
    expect(queue.added.filter((j) => j.queue === 'interpret')).toHaveLength(1);
  });

  it('a resend of the same clientId returns the first dream, even with another text', async () => {
    const { auth } = await signedInUser(app);
    const first = await post(auth, {
      clientId: 'client-offline-1',
      text: 'The first telling.',
    }).expect(201);
    const again = await post(auth, {
      clientId: 'client-offline-1',
      text: 'Typed again later.',
    }).expect(200);
    expect(again.body.id).toBe(first.body.id);
    expect(again.body.text).toBe('The first telling.');
    expect(queue.added.filter((j) => j.queue === 'interpret')).toHaveLength(1);
  });

  it('the same clientId from two users is two dreams', async () => {
    const anna = await signedInUser(app);
    const bob = await signedInUser(app);
    const a = await post(anna.auth, { clientId: 'client-shared-1', text: 'Anna’s dream.' }).expect(
      201,
    );
    const b = await post(bob.auth, { clientId: 'client-shared-1', text: 'Bob’s dream.' }).expect(
      201,
    );
    expect(a.body.id).not.toBe(b.body.id);
  });

  it('refuses what the schema does not allow, naming the field', async () => {
    const { auth } = await signedInUser(app);
    const cases: Array<[object, string]> = [
      [{ clientId: 'client-long-1', text: 'x'.repeat(INPUT_LIMITS.dreamTextMaxChars + 1) }, 'text'],
      [{ clientId: 'client-short-1', text: '  a ' }, 'text'],
      [{ clientId: 'short', text: 'A long enough dream.' }, 'clientId'],
      [
        {
          clientId: 'client-emo-1',
          text: 'A long enough dream.',
          details: { emotions: ['fear', 'fear'], recurrence: 'never', someoneSpecific: false },
        },
        'details.emotions',
      ],
      [
        {
          clientId: 'client-emo-2',
          text: 'A long enough dream.',
          details: { emotions: ['angry'], recurrence: 'never', someoneSpecific: false },
        },
        'details.emotions.0',
      ],
    ];
    for (const [body, path] of cases) {
      const res = await post(auth, body).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      expect(res.body.error.details.issues.map((i: { path: string }) => i.path)).toContain(path);
    }
    expect(await prisma.dream.count()).toBe(0);
  });

  it('needs a session', async () => {
    await request(app.getHttpServer())
      .post('/v1/dreams')
      .send({ clientId: 'client-anon-1', text: 'Nobody signed in.' })
      .expect(401);
  });
});
