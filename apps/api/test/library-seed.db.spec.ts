import { LIBRARY_CONTENT } from '@dreamer/shared';
import type { PrismaClient } from '@prisma/client';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { seedLibrary } from '../prisma/seed-library';
import { LIBRARY_IMAGES_DIR, syncLibraryImages } from '../src/library/library-seed';
import { MemoryStorage } from '../src/storage/memory.storage';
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

  it('puts the tile images into storage once, under a key that changes with the file', async () => {
    await seedLibrary(prisma);
    const dir = mkdtempSync(join(tmpdir(), 'library-images-'));
    try {
      writeFileSync(join(dir, 'falling.webp'), 'falling v1');
      writeFileSync(join(dir, 'water.webp'), 'water');
      writeFileSync(join(dir, 'not-a-symbol.webp'), 'nothing');
      const storage = new MemoryStorage();

      expect(await syncLibraryImages(prisma, storage, dir)).toEqual({ uploaded: 2 });
      const falling = await prisma.librarySymbol.findUniqueOrThrow({ where: { slug: 'falling' } });
      expect(falling.imageKey).toMatch(/^library\/falling-[0-9a-f]{10}\.webp$/);
      expect(storage.objects.get(falling.imageKey!)?.contentType).toBe('image/webp');

      expect(await syncLibraryImages(prisma, storage, dir)).toEqual({ uploaded: 0 });

      writeFileSync(join(dir, 'falling.webp'), 'falling v2');
      expect(await syncLibraryImages(prisma, storage, dir)).toEqual({ uploaded: 1 });
      const replaced = await prisma.librarySymbol.findUniqueOrThrow({ where: { slug: 'falling' } });
      expect(replaced.imageKey).not.toBe(falling.imageKey);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('has an image in the repository for every symbol', async () => {
    const { readdirSync } = await import('node:fs');
    const files = new Set(readdirSync(LIBRARY_IMAGES_DIR));
    const missing = LIBRARY_CONTENT.filter((s) => !files.has(`${s.slug}.webp`)).map((s) => s.slug);
    expect(missing).toEqual([]);
  });
});
