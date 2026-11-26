import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { seedKnowledgeBase } from '../knowledge/kb-seed';

/**
 * Loads the knowledge base into the database the environment points at:
 *   pnpm db:seed-kb [--overwrite]          (locally)
 *   node dist/cli/seed-kb.js               (in the image)
 * Content only, no personal data. Production only on Tony's go-ahead.
 */
export async function runSeedKnowledgeBase(overwrite: boolean): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await seedKnowledgeBase(prisma, { overwrite });
    console.log(
      `Knowledge base: ${result.sources} sources, ${result.created} findings created, ${result.updated} updated, ${result.removed} removed, ${result.symbols} dictionary symbols`,
    );
    // Library pages show the dictionary and the index holds it: both reload now.
    if (process.env.REDIS_URL) {
      const redis = new Redis(process.env.REDIS_URL);
      await redis.incr('library:version');
      await redis.incr('kb:version');
      await redis.quit();
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module)
  runSeedKnowledgeBase(process.argv.includes('--overwrite')).catch((error: Error) => {
    console.error(`Knowledge base seed failed: ${error.message}`);
    process.exit(1);
  });
