import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import type { PrismaClient } from '@prisma/client';
import type { ObjectStorage } from '../storage/object-storage';

/**
 * Loads the library (content only, no personal data - so unlike the demo
 * seed it may run in production, on Tony's go-ahead). In src so the image
 * carries it (dist/cli/seed-library.js). New symbols are
 * created; existing ones are left as the admin edited them unless
 * `overwrite` - the file is the first draft, the admin the living copy.
 */
export async function seedLibrary(
  prisma: PrismaClient,
  { overwrite = false }: { overwrite?: boolean } = {},
): Promise<{ created: number; updated: number }> {
  let created = 0;
  let updated = 0;
  for (const entry of LIBRARY_CONTENT) {
    const data = {
      title: entry.title,
      meaning: entry.meaning,
      icon: entry.icon,
      categories: entry.categories,
      popularity: entry.popularity,
      synonyms: entry.synonyms,
      description: entry.description,
      question: entry.question,
      lenses: entry.lenses,
      related: entry.related,
    };
    const exists = await prisma.librarySymbol.findUnique({
      where: { slug: entry.slug },
      select: { slug: true },
    });
    if (!exists) {
      await prisma.librarySymbol.create({ data: { slug: entry.slug, ...data } });
      created++;
    } else if (overwrite) {
      await prisma.librarySymbol.update({ where: { slug: entry.slug }, data });
      updated++;
    }
  }
  return { created, updated };
}

/** apps/api/assets/library, from src/library (dev) and dist/library (build) alike. */
export const LIBRARY_IMAGES_DIR = resolve(__dirname, '../../assets/library');

/**
 * Puts the tile images of the library (assets/library/<slug>.webp, in the
 * repository) into object storage and onto their symbols. The key carries a
 * hash of the file, so a replaced image gets a new key - no stale cache - and
 * an unchanged one is never uploaded twice.
 */
export async function syncLibraryImages(
  prisma: PrismaClient,
  storage: Pick<ObjectStorage, 'put'>,
  dir = LIBRARY_IMAGES_DIR,
): Promise<{ uploaded: number }> {
  if (!existsSync(dir)) return { uploaded: 0 };
  let uploaded = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.webp'))) {
    const slug = file.replace(/\.webp$/, '');
    const body = readFileSync(join(dir, file));
    const key = `library/${slug}-${createHash('sha256').update(body).digest('hex').slice(0, 10)}.webp`;
    const symbol = await prisma.librarySymbol.findUnique({
      where: { slug },
      select: { imageKey: true },
    });
    if (!symbol || symbol.imageKey === key) continue;
    await storage.put(key, body, 'image/webp');
    await prisma.librarySymbol.update({ where: { slug }, data: { imageKey: key } });
    uploaded++;
  }
  return { uploaded };
}
