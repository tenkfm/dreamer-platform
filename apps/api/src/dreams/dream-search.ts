import { Prisma } from '@prisma/client';
import { AppException } from '../common/errors/app-exception';

type Db = Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * Recomputes the journal search vector of a dream (SQL function
 * `dream_search_vector`). The text is stored encrypted, so the caller passes
 * it in plain; the vector keeps its stemmed words (docs/security.md). Called
 * whenever what it reads changes: created, interpreted, retitled.
 */
export function reindexDream(
  db: Db,
  dreamId: string,
  plainText: string,
): Prisma.PrismaPromise<number> {
  return db.$executeRaw`UPDATE "dreams" SET "search" = dream_search_vector("id", ${plainText}) WHERE "id" = ${dreamId}::uuid`;
}

/**
 * A fragment of the text around the first word the search matched, the
 * matched words wrapped in `**` - computed here, since the database only
 * sees the encrypted text.
 */
export function snippetOf(text: string, q: string, around = 8): string | null {
  const terms = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!terms.length) return null;
  const words = text.split(/\s+/).filter(Boolean);
  const hits = (word: string) => {
    const bare = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    return terms.some(
      (t) => bare.startsWith(t) || (t.length > 3 && bare.startsWith(t.slice(0, -1))),
    );
  };
  const first = words.findIndex(hits);
  if (first < 0) return null;
  const from = Math.max(0, first - around);
  const to = Math.min(words.length, first + around + 1);
  const body = words
    .slice(from, to)
    .map((w) => (hits(w) ? `**${w}**` : w))
    .join(' ');
  return `${from > 0 ? '... ' : ''}${body}${to < words.length ? ' ...' : ''}`;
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
