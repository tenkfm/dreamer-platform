import { LIBRARY_CONTENT } from '@dreamer/shared';
import type { PrismaClient } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { seedLibrary } from '../prisma/seed-library';
import { resetDatabase, testPrisma } from './database';

const prisma = testPrisma() as unknown as PrismaClient;

describe('library seed', () => {
  beforeEach(() => resetDatabase(testPrisma()));

  it('loads every symbol with its lenses once, and leaves admin edits alone', async () => {
    expect(await seedLibrary(prisma)).toEqual({ created: LIBRARY_CONTENT.length, updated: 0 });
    const teeth = await prisma.librarySymbol.findUniqueOrThrow({
      where: { slug: 'teeth-falling-out' },
    });
    expect(teeth).toMatchObject({
      title: 'Teeth falling out',
      categories: ['popular', 'fear'],
      published: true,
    });
    expect(teeth.lenses).toMatchObject({
      psychology: expect.any(String),
      dreamBook: expect.any(String),
    });

    await prisma.librarySymbol.update({
      where: { slug: 'teeth-falling-out' },
      data: { meaning: 'Edited in the admin' },
    });
    expect(await seedLibrary(prisma)).toEqual({ created: 0, updated: 0 });
    expect(
      (await prisma.librarySymbol.findUniqueOrThrow({ where: { slug: 'teeth-falling-out' } }))
        .meaning,
    ).toBe('Edited in the admin');

    expect(await seedLibrary(prisma, { overwrite: true })).toEqual({
      created: 0,
      updated: LIBRARY_CONTENT.length,
    });
    expect(
      (await prisma.librarySymbol.findUniqueOrThrow({ where: { slug: 'teeth-falling-out' } }))
        .meaning,
    ).toBe('Control and self-image');
  });
});
