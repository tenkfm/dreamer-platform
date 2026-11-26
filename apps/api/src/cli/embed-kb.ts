import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { EmbeddingService } from '../ai/embeddings/embedding.service';
import { KB_VERSION_KEY } from '../knowledge/kb-index.service';
import { findingText } from '../knowledge/kb-search';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

/**
 * Vectors for the knowledge base findings that have none for the current
 * EMBEDDING_MODEL (after db:seed-kb, or after the model changed):
 *   pnpm kb:embed                 (locally)
 *   node dist/cli/embed-kb.js     (in the image)
 * Costs embedding calls (~$0.01 for the whole base). Production only on Tony's go-ahead.
 */
async function main(): Promise<void> {
  process.env.RUN_WORKERS = 'false';
  const { AppModule } = await import('../app.module');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const embeddings = app.get(EmbeddingService);
    const prisma = app.get(PrismaService);
    if (embeddings.isMock) console.warn('EMBEDDING_MODEL is not set: vectors come from the mock.');
    const todo = await prisma.kbFinding.findMany({
      where: { OR: [{ embeddingModel: { not: embeddings.model } }, { embeddingModel: null }] },
      select: { id: true, claim: true, topics: true, conditions: true, appUse: true },
    });
    for (let i = 0; i < todo.length; i += 100) {
      const batch = todo.slice(i, i + 100);
      const vectors = await embeddings.embed(batch.map(findingText), 'RETRIEVAL_DOCUMENT', {
        kind: 'kb',
      });
      await prisma.$transaction(
        batch.map((f, j) =>
          prisma.kbFinding.update({
            where: { id: f.id },
            data: { embedding: vectors[j]!, embeddingModel: embeddings.model },
          }),
        ),
      );
      process.stdout.write('.');
    }
    if (todo.length) await app.get(RedisService).client.incr(KB_VERSION_KEY);
    console.log(
      `\n${todo.length} findings embedded with ${embeddings.model} (${embeddings.dim} dims)`,
    );
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(`Embedding failed: ${error.message}`);
  process.exit(1);
});
