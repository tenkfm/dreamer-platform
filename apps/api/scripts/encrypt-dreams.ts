import 'reflect-metadata';
import { reindexDream } from '../src/dreams/dream-search';
import { DreamTextCipher } from '../src/dreams/dream-text';
import { EncryptionService } from '../src/crypto/encryption.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { bootContext } from './eval/common';

/**
 * Encrypts dream texts and notes written before encryption (BE-10.2), and
 * rebuilds their search vectors from the plaintext. Idempotent: encrypted
 * rows are skipped. For development and staging data; production has none.
 *
 *   pnpm --filter @dreamer/api db:encrypt-dreams
 */
async function main(): Promise<void> {
  const app = await bootContext();
  const prisma = app.get(PrismaService);
  const cipher = app.get(DreamTextCipher);
  const encryption = app.get(EncryptionService);
  let done = 0;
  for (;;) {
    const batch = await prisma.dream.findMany({
      where: { NOT: { text: { startsWith: 'v1:' } } },
      select: { id: true, text: true, notes: true },
      take: 200,
    });
    if (!batch.length) break;
    for (const dream of batch) {
      await prisma.$transaction([
        prisma.dream.update({
          where: { id: dream.id },
          data: {
            text: cipher.seal(dream.text),
            notes: encryption.isEncrypted(dream.notes) ? dream.notes : cipher.seal(dream.notes),
          },
        }),
        reindexDream(prisma, dream.id, dream.text),
      ]);
      done++;
    }
  }
  console.log(`Encrypted ${done} dreams`);
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
