import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { seedLibrary, syncLibraryImages } from '../library/library-seed';
import { storageFromEnv } from './storage-from-env';

/**
 * Loads the symbol library into the database the environment points at:
 *   pnpm db:seed-library [--overwrite]                 (locally)
 *   node dist/cli/seed-library.js                      (in the image; SEED_LIBRARY_ON_START runs it)
 * New symbols are created; existing ones are kept as the admin edited them
 * unless --overwrite. Tile images from assets/library go to storage when new or
 * changed. Production only on Tony's go-ahead.
 */
export async function runSeedLibrary(overwrite: boolean): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedLibrary(prisma, { overwrite });
    const images = await syncLibraryImages(prisma, storageFromEnv());
    console.log(
      `Library: ${result.created} created, ${result.updated} updated, ${images.uploaded} images uploaded`,
    );
    // The API caches library answers by a version (LibraryService): bump it so they refresh now.
    if (process.env.REDIS_URL && result.created + result.updated + images.uploaded > 0) {
      const redis = new Redis(process.env.REDIS_URL);
      await redis.incr('library:version');
      await redis.quit();
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  runSeedLibrary(process.argv.includes('--overwrite')).catch((error: Error) => {
    console.error(`Library seed failed: ${error.message}`);
    process.exit(1);
  });
