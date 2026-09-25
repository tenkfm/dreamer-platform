import { LIBRARY_CONTENT } from '@dreamer/shared';
import type { PrismaClient } from '@prisma/client';

/**
 * Loads the library (content only, no personal data - so unlike the demo
 * seed it may run in production, on Tony's go-ahead). New symbols are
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

/** `pnpm db:seed-library [--overwrite]` */
if (require.main === module) {
  void (async () => {
    const { PrismaClient: Client } = await import('@prisma/client');
    const prisma = new Client();
    try {
      const result = await seedLibrary(prisma, { overwrite: process.argv.includes('--overwrite') });
      console.log(`Library: ${result.created} created, ${result.updated} updated`);
      // The API caches library answers by a version (LibraryService): bump it so they refresh now.
      if (process.env.REDIS_URL && result.created + result.updated > 0) {
        const { default: Redis } = await import('ioredis');
        const redis = new Redis(process.env.REDIS_URL);
        await redis.incr('library:version');
        await redis.quit();
      }
    } finally {
      await prisma.$disconnect();
    }
  })();
}
