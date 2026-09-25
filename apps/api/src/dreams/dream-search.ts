import { Prisma } from '@prisma/client';
import { AppException } from '../common/errors/app-exception';

type Db = Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * Recomputes the journal search vector of a dream (SQL function
 * `dream_search_vector`, migration dream_search). Called whenever what it
 * reads changes: the dream is created, interpreted, retitled.
 */
export function reindexDream(db: Db, dreamId: string): Prisma.PrismaPromise<number> {
  return db.$executeRaw`UPDATE "dreams" SET "search" = dream_search_vector("id") WHERE "id" = ${dreamId}::uuid`;
}

/**
 * The search box as a tsquery: every word must match, each as a prefix, so
 * results follow the typing ("stai" finds "stairs"). Only letters and digits
 * reach the query - nothing the user types is tsquery syntax. null: nothing
 * searchable.
 */
export function prefixQuery(q: string): string | null {
  const words =
    q
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.slice(0, 8) ?? [];
  return words.length ? words.map((w) => `${w}:*`).join(' & ') : null;
}

/** The journal's keyset cursor: the last row's (createdAt, id), opaque to the app. */
export function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(JSON.stringify([createdAt.toISOString(), id])).toString('base64url');
}

export function decodeCursor(cursor: string): { createdAt: Date; id: string } {
  try {
    const [at, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as [string, string];
    const createdAt = new Date(at);
    if (Number.isNaN(createdAt.getTime()) || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error();
    return { createdAt, id };
  } catch {
    throw new AppException('VALIDATION_FAILED', 'Invalid cursor', {
      issues: [{ path: 'cursor', message: 'Not a cursor from this API' }],
    });
  }
}
