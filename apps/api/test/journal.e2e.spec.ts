import type { INestApplication } from '@nestjs/common';
import type { Emotion } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InterpretationService } from '../src/interpretation/interpretation.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 8, 24, 12);

interface JournalDream {
  text: string;
  title?: string;
  emotions?: Emotion[];
  daysAgo?: number;
  lens?: string;
  symbols?: Array<[name: string, keyword: string]>;
}

/** A finished dream as the worker leaves it, search vector included. */
async function journalDream(userId: string, d: JournalDream, i: number) {
  const dream = await prisma.dream.create({
    data: {
      userId,
      clientId: `journal-${i}-${Math.random().toString(36).slice(2)}`,
      text: d.text,
      title: d.title ?? `Dream ${i}`,
      emotions: d.emotions ?? [],
      status: 'ready',
      analysisStep: 4,
      createdAt: new Date(NOW - (d.daysAgo ?? i) * DAY),
      interpretation: {
        create: {
          schemaVersion: 1,
          promptVersion: 'interpret/v1',
          provider: 'mock',
          model: 'mock',
          content: {
            lenses: { psychology: d.lens ?? 'A calm reading.', spiritual: 's', dreamBook: 'b' },
            forYou: 'What stays with you?',
            imagePrompt: 'sky',
          },
        },
      },
      symbols: {
        create: (d.symbols ?? []).map(([name, keyword], position) => ({
          position,
          name,
          meaning: 'Something',
          icon: 'sparkle',
          keyword,
        })),
      },
    },
  });
  await prisma.$executeRaw`UPDATE "dreams" SET "search" = dream_search_vector("id", "text") WHERE "id" = ${dream.id}::uuid`;
  return dream;
}

describe('GET /v1/dreams - the journal', () => {
  let app: INestApplication;
  beforeAll(async () => {
    app = await createTestApp({ real: true });
  });
  afterAll(() => app.close());
  beforeEach(() => Promise.all([resetDatabase(prisma), resetRedis()]));

  const list = (auth: Record<string, string>, query = '') =>
    request(app.getHttpServer()).get(`/v1/dreams${query}`).set(auth);

  it('pages of 20, newest first, with a stable cursor while new dreams arrive', async () => {
    const { user, auth } = await signedInUser(app);
    for (let i = 0; i < 45; i++) await journalDream(user.id, { text: `Dream number ${i}` }, i);
    const other = await signedInUser(app);
    await journalDream(other.user.id, { text: 'Someone else’s dream' }, 0);

    const first = await list(auth).expect(200);
    expect(first.body.items).toHaveLength(20);
    expect(first.body.items[0]).toMatchObject({ title: 'Dream 0', snippet: null });
    // A dream told meanwhile does not shift the next page.
    await journalDream(user.id, { text: 'Brand new', daysAgo: -1 }, 99);
    const second = await list(auth, `?cursor=${first.body.nextCursor}`).expect(200);
    const third = await list(auth, `?cursor=${second.body.nextCursor}`).expect(200);
    expect(third.body.items).toHaveLength(5);
    expect(third.body.nextCursor).toBeNull();

    const titles = [...first.body.items, ...second.body.items, ...third.body.items].map(
      (d: { title: string }) => d.title,
    );
    expect(titles).toEqual(Array.from({ length: 45 }, (_, i) => `Dream ${i}`));
  });

  it('groups by the user’s week and filters by emotion', async () => {
    const { user, auth } = await signedInUser(app);
    await prisma.profile.update({ where: { userId: user.id }, data: { timezone: 'Asia/Tokyo' } });
    await journalDream(user.id, { text: 'Fear', emotions: ['fear', 'anxiety'], daysAgo: 1 }, 1);
    await journalDream(user.id, { text: 'Joy', emotions: ['joy'], daysAgo: 2 }, 2);

    const { body } = await list(auth, '?emotion=anxiety').expect(200);
    expect(body.items.map((d: { emotions: string[] }) => d.emotions)).toEqual([
      ['fear', 'anxiety'],
    ]);
    // 2026-09-23 12:00 UTC is a Wednesday in Tokyo too: its week starts on Monday the 21st.
    expect(body.items[0].weekOf).toBe('2026-09-21');
    await list(auth, '?emotion=angry').expect(400);
  });

  it('searches titles, symbols, the text and the interpretation, by word prefix', async () => {
    const { user, auth } = await signedInUser(app);
    await journalDream(
      user.id,
      {
        title: 'The house with endless stairs',
        text: 'I was back in my grandmother’s house and the hallway kept getting longer.',
        symbols: [['A voice calling', 'voice']],
        lens: 'Endless stairs often appear when you are working through something slowly.',
      },
      1,
    );
    await journalDream(user.id, { title: 'Chased', text: 'Lanterns in a night market.' }, 2);

    const titleOf = async (q: string) =>
      (await list(auth, `?q=${encodeURIComponent(q)}`).expect(200)).body.items.map(
        (d: { title: string }) => d.title,
      );
    expect(await titleOf('stai')).toEqual(['The house with endless stairs']); // prefix + stem
    expect(await titleOf('grandmother hallway')).toEqual(['The house with endless stairs']);
    expect(await titleOf('slowly')).toEqual(['The house with endless stairs']); // interpretation
    expect(await titleOf('voice')).toEqual(['The house with endless stairs']); // symbol
    expect(await titleOf('lantern')).toEqual(['Chased']);
    expect(await titleOf('ocean')).toEqual([]);
    // Nothing the user types is query syntax.
    expect(await titleOf("stairs & ! | ' :*")).toEqual(['The house with endless stairs']);
    expect(await titleOf('!!!')).toEqual([]);

    const { body } = await list(auth, '?q=hallway').expect(200);
    expect(body.items[0].snippet).toContain('**hallway**');
  });

  it('a dream is searchable as soon as it is told, and by its interpretation once written', async () => {
    const { auth } = await signedInUser(app);
    const { body } = await request(app.getHttpServer())
      .post('/v1/dreams')
      .set(auth)
      .send({ clientId: 'client-search-1', text: 'A lighthouse blinking in thick fog.' })
      .expect(201);
    const ids = async (q: string) =>
      (await list(auth, `?q=${q}`).expect(200)).body.items.map((d: { id: string }) => d.id);
    expect(await ids('lighthouse')).toEqual([body.id]);

    await app.get(InterpretationService).run(body.id, true);
    const interpretation = await prisma.interpretation.findUniqueOrThrow({
      where: { dreamId: body.id },
    });
    const lens = (interpretation.content as { lenses: { spiritual: string } }).lenses.spiritual;
    const word = lens.match(/[a-z]{7,}/i)![0]!;
    expect(await ids(word)).toEqual([body.id]);
  });

  it('refuses a cursor it did not make', async () => {
    const { auth } = await signedInUser(app);
    const res = await list(auth, '?cursor=not-a-cursor').expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('searches 1000 dreams in under 300 ms', async () => {
    const { user, auth } = await signedInUser(app);
    const words = ['stairs', 'lake', 'forest', 'mother', 'exam', 'teeth', 'flying', 'ocean'];
    await prisma.dream.createMany({
      data: Array.from({ length: 1000 }, (_, i) => ({
        userId: user.id,
        clientId: `bulk-${i}`,
        text: `I dreamed of ${words[i % words.length]} and ${words[(i * 3) % words.length]} near a quiet house number ${i}.`,
        title: `Night ${i}`,
        emotions: [(['fear', 'joy', 'calm'] as const)[i % 3]!],
        status: 'ready' as const,
        createdAt: new Date(NOW - i * 3_600_000),
      })),
    });
    await prisma.$executeRaw`UPDATE "dreams" SET "search" = dream_search_vector("id", "text") WHERE "userId" = ${user.id}::uuid`;
    await prisma.$executeRaw`ANALYZE "dreams"`;

    await list(auth, '?q=forest').expect(200); // warm
    const timings: number[] = [];
    for (const q of ['forest', 'lake mother', 'fly', 'house']) {
      const started = performance.now();
      const res = await list(auth, `?q=${encodeURIComponent(q)}`).expect(200);
      timings.push(performance.now() - started);
      expect(res.body.items.length).toBeGreaterThan(0);
    }
    expect(Math.max(...timings)).toBeLessThan(300);
  }, 60_000);
});
