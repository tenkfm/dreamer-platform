import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { seedLibrary, syncLibraryImages } from '../library/library-seed';
import { LocalStorage } from '../storage/local.storage';
import type { ObjectStorage } from '../storage/object-storage';
import { R2Storage } from '../storage/r2.storage';

/** The same storage the API uses (StorageModule): R2 when configured, the local folder otherwise. */
function storageFromEnv(): ObjectStorage {
  const env = process.env;
  if (env.R2_ENDPOINT && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET)
    return new R2Storage({
      endpoint: env.R2_ENDPOINT,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      bucket: env.R2_BUCKET,
      publicBaseUrl: env.R2_PUBLIC_BASE_URL ?? '',
      signedUrlTtlSec: Number(env.R2_SIGNED_URL_TTL_SECONDS ?? 3600),
    });
  return new LocalStorage(
    join(process.cwd(), '.storage'),
    `${env.APP_URL ?? 'http://localhost:3100'}/v1`,
  );
}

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
