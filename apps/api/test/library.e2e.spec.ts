import type { INestApplication } from '@nestjs/common';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedLibrary } from '../prisma/seed-library';
import { LibraryService } from '../src/library/library.service';
import { createTestApp } from './app';
import { signedInUser } from './auth-helpers';
import { resetDatabase, testPrisma } from './database';
import { resetRedis } from './redis';

const prisma = testPrisma();

describe('GET /v1/library/symbols', () => {
  let app: INestApplication;
  let auth: Record<string, string>;
  beforeAll(async () => {
    app = await createTestApp({ real: true });
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await Promise.all([resetDatabase(prisma), resetRedis()]);
    await seedLibrary(prisma as unknown as PrismaClient);
    ({ auth } = await signedInUser(app));
  });

  const get = (path: string) =>
    request(app.getHttpServer()).get(`/v1/library/symbols${path}`).set(auth);
  const titles = async (path: string) =>
    (await get(path).expect(200)).body.items.map((s: { title: string }) => s.title);

  it('opens on the Popular shelf with the design’s eight first', async () => {
    const popular = await titles('?category=popular');
    expect(popular.slice(0, 8)).toEqual([
      'Teeth falling out',
      'Falling',
      'Your ex',
      'Being chased',
      'Water',
      'Flying',
      'Snakes',
      'Pregnancy',
    ]);
    const { body } = await get('?category=animals').expect(200);
    expect(body.items.length).toBeGreaterThanOrEqual(6);
    for (const item of body.items) expect(item.categories).toContain('animals');
    expect(body.items[0]).toEqual({
      slug: expect.any(String),
      title: expect.any(String),
      meaning: expect.any(String),
      icon: expect.any(String),
      imageUrl: null,
      categories: expect.any(Array),
    });
  });

  it('searches titles, meanings and synonyms, ignoring the shelf', async () => {
    expect(await titles('?q=teeth')).toEqual(['Teeth falling out']);
    expect(await titles('?q=TEETH&category=animals')).toEqual(['Teeth falling out']);
    expect(await titles('?q=staircase')).toEqual(['Stairs']);
    expect(await titles('?q=self-image')).toEqual(['Teeth falling out']);
    expect(await titles('?q=zzz')).toEqual([]);
    // Wildcards are text, not patterns.
    expect(await titles('?q=%25')).toEqual([]);
    expect(await titles('?q=_')).toEqual([]);
  });

  it('pages through the whole library', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res: { body: { items: Array<{ slug: string }>; nextCursor: string | null } } =
        await get(`?limit=25${cursor ? `&cursor=${cursor}` : ''}`).expect(200);
      seen.push(...res.body.items.map((s) => s.slug));
      cursor = res.body.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(LIBRARY_CONTENT.length);
    expect(new Set(seen).size).toBe(LIBRARY_CONTENT.length);
    await get('?cursor=nope').expect(400);
  });

  it('a symbol’s page: description, question, the three lenses, live related links', async () => {
    const { body } = await get('/teeth-falling-out').expect(200);
    expect(body).toMatchObject({
      slug: 'teeth-falling-out',
      title: 'Teeth falling out',
      question: 'Where in your life do you feel less in control than you would like?',
      lenses: {
        psychology: expect.stringContaining('control'),
        spiritual: expect.any(String),
        dreamBook: expect.any(String),
      },
      related: ['falling', 'naked-in-public', 'hair', 'mirror'],
    });

    await prisma.librarySymbol.update({ where: { slug: 'hair' }, data: { published: false } });
    await app.get(LibraryService).invalidate();
    expect((await get('/teeth-falling-out').expect(200)).body.related).toEqual([
      'falling',
      'naked-in-public',
      'mirror',
    ]);
    await get('/hair').expect(404);
    await get('/no-such-symbol').expect(404);
    await get('/Bad%20Slug').expect(400);
  });

  it('answers from the cache until the content changes', async () => {
    await get('?q=teeth').expect(200);
    const started = performance.now();
    await get('?q=teeth').expect(200);
    expect(performance.now() - started).toBeLessThan(150);

    await prisma.librarySymbol.update({
      where: { slug: 'teeth-falling-out' },
      data: { title: 'Teeth, falling' },
    });
    expect(await titles('?q=teeth')).toEqual(['Teeth falling out']);
    await app.get(LibraryService).invalidate();
    expect(await titles('?q=teeth')).toEqual(['Teeth, falling']);
  });

  it('needs a session', async () => {
    await request(app.getHttpServer()).get('/v1/library/symbols').expect(401);
  });
});
