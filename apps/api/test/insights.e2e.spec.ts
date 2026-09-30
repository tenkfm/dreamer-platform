import type { INestApplication } from '@nestjs/common';
import type { Emotion } from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const NOW = new Date('2026-09-24T09:00:00Z'); // a Thursday

async function dream(userId: string, iso: string, symbols: string[], emotions: Emotion[] = []) {
  return prisma.dream.create({
    data: {
      userId,
      clientId: `insight-${Math.random().toString(36).slice(2)}`,
      text: 'A dream.',
      status: 'ready',
      emotions,
      createdAt: new Date(iso),
      symbols: {
        create: symbols.map((keyword, position) => ({
          position,
          name: keyword,
          meaning: 'Something',
          icon: 'sparkle',
          keyword,
        })),
      },
    },
  });
}

describe('insights', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({ real: true });
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  });
  afterEach(() => vi.useRealTimers());

  const get = (auth: Record<string, string>, path: string) =>
    request(app.getHttpServer()).get(`/v1/insights/${path}`).set(auth);

  async function journal() {
    const session = await signedInUser(app);
    const id = session.user.id;
    await dream(id, '2026-09-24T06:00:00Z', ['stairs', 'house'], ['anxiety']);
    await dream(id, '2026-09-22T06:00:00Z', ['staircase', 'lake'], ['joy', 'anxiety']);
    await dream(id, '2026-09-21T06:00:00Z', ['lake'], ['calm']);
    await dream(id, '2026-09-10T06:00:00Z', ['exam'], ['fear']);
    await dream(id, '2026-08-30T06:00:00Z', ['stairs'], ['fear']);
    return session;
  }

  it('Home: the week strip and the morning insight', async () => {
    const { auth } = await journal();
    const week = await get(auth, 'week').expect(200);
    expect(week.body.count).toBe(3);
    expect(
      week.body.days
        .filter((d: { caught: boolean }) => d.caught)
        .map((d: { date: string }) => d.date),
    ).toEqual(['2026-09-21', '2026-09-22', '2026-09-24']);
    expect(week.body.days.find((d: { isToday: boolean }) => d.isToday).date).toBe('2026-09-24');

    const morning = await get(auth, 'morning').expect(200);
    expect(morning.body).toEqual({
      symbol: 'stairs',
      count: 2,
      text: 'Stairs appeared in 2 of your dreams this week.',
    });
  });

  it('no pattern yet: the morning insight is null', async () => {
    const { user, auth } = await signedInUser(app);
    await dream(user.id, '2026-09-24T06:00:00Z', ['owl']);
    const res = await get(auth, 'morning').expect(200);
    expect(res.body).toBeNull();
  });

  it('Journal: the month summary, this month or a past one', async () => {
    const { auth } = await journal();
    const month = await get(auth, 'month').expect(200);
    expect(month.body).toMatchObject({
      month: '2026-09',
      monthName: 'September',
      dreamCount: 4,
      nightsSoFar: 24,
      topSymbol: 'stairs',
      recurringSymbols: [
        { keyword: 'stairs', count: 2 },
        { keyword: 'lake', count: 2 },
      ],
    });
    expect(month.body.emotions[0]).toEqual({ emotion: 'anxiety', share: 0.4 });
    const august = await get(auth, 'month?month=2026-08').expect(200);
    expect(august.body).toMatchObject({ dreamCount: 1, nightsSoFar: 31, topSymbol: 'stairs' });
    await get(auth, 'month?month=2026-10').expect(400);
    await get(auth, 'month?month=September').expect(400);
  });

  it('follows the user’s time zone', async () => {
    const { user, auth } = await journal();
    // In Honolulu (UTC-10) Monday 06:00 UTC is still Sunday, last week.
    await prisma.profile.update({
      where: { userId: user.id },
      data: { timezone: 'Pacific/Honolulu' },
    });
    const week = await get(auth, 'week').expect(200);
    expect(week.body.count).toBe(2);
    expect(week.body.days[0].date).toBe('2026-09-21');
  });

  it('answers from the cache, and a new or deleted dream refreshes it at once', async () => {
    const { user, auth } = await journal();
    await get(auth, 'week').expect(200);
    const started = performance.now();
    await get(auth, 'week').expect(200);
    expect(performance.now() - started).toBeLessThan(150);

    // Written behind the API's back: the cache does not see it...
    await dream(user.id, '2026-09-23T06:00:00Z', ['owl']);
    expect((await get(auth, 'week').expect(200)).body.count).toBe(3);

    // ...a dream told through the API does, and so does a deletion.
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-insight-new', text: 'Another dream tonight.' })
      .expect(201);
    // The fake clock is Node's; Postgres stamps createdAt with the real date, which has
    // left this week since the test was written. Put the new dream on the faked "today".
    await prisma.dream.update({ where: { id: body.id }, data: { createdAt: NOW } });
    expect((await get(auth, 'week').expect(200)).body.count).toBe(5);
    await request(app.getHttpServer()).delete(`/v1/dreams/${body.id}`).set(auth).expect(204);
    expect((await get(auth, 'week').expect(200)).body.count).toBe(4);
  });
});
