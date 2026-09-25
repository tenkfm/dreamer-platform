import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma, type LibrarySymbol as SymbolRow } from '@prisma/client';
import {
  GlyphSchema,
  LibraryLensesSchema,
  type LibraryQuery,
  type LibrarySymbol,
  type LibrarySymbolList,
  type LibrarySymbolListItem,
} from '@dreamer/shared';
import { AppException, notFound } from '../common/errors/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage';

/** Edits in the admin drop the cache at once; this bounds a seed run from outside. */
const CACHE_TTL_SEC = 600;
const VERSION_KEY = 'library:version';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

function decodeOffset(cursor: string): number {
  const offset = Number(Buffer.from(cursor, 'base64url').toString());
  if (!Number.isInteger(offset) || offset < 0)
    throw new AppException('VALIDATION_FAILED', 'Invalid cursor', {
      issues: [{ path: 'cursor', message: 'Not a cursor from this API' }],
    });
  return offset;
}

/**
 * The Library: the same content for everyone, so answers are cached by query
 * (not per user). Most popular first. A search looks at titles, meanings and
 * synonyms ("staircase" finds Stairs) and ignores the shelf - someone typing
 * is looking for one symbol, not browsing (the web demo's rule too).
 */
@Injectable()
export class LibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /** The content changed (admin edit, seed): every cached answer is stale. */
  async invalidate(): Promise<void> {
    await this.redis.client.incr(VERSION_KEY);
  }

  private async cached<T>(name: string, compute: () => Promise<T>): Promise<T> {
    const version = (await this.redis.client.get(VERSION_KEY)) ?? '0';
    const key = `library:v${version}:${createHash('sha256').update(name).digest('hex').slice(0, 24)}`;
    const hit = await this.redis.client.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
    const value = await compute();
    await this.redis.client.set(key, JSON.stringify(value), 'EX', CACHE_TTL_SEC);
    return value;
  }

  private async tile(row: SymbolRow): Promise<LibrarySymbolListItem> {
    return {
      slug: row.slug,
      title: row.title,
      meaning: row.meaning,
      icon: GlyphSchema.catch('sparkle').parse(row.icon),
      imageUrl: row.imageKey ? await this.storage.url(row.imageKey) : null,
      categories: row.categories,
    };
  }

  list(query: LibraryQuery): Promise<LibrarySymbolList> {
    return this.cached(`list:${JSON.stringify(query)}`, async () => {
      const offset = query.cursor ? decodeOffset(query.cursor) : 0;
      const conditions = [Prisma.sql`"published"`];
      if (query.q) {
        const like = `%${escapeLike(query.q.toLowerCase())}%`;
        conditions.push(Prisma.sql`(
          lower("title") LIKE ${like} OR lower("meaning") LIKE ${like}
          OR EXISTS (SELECT 1 FROM unnest("synonyms") s WHERE lower(s) LIKE ${like}))`);
      } else if (query.category) {
        conditions.push(Prisma.sql`${query.category}::"LibraryCategory" = ANY("categories")`);
      }
      const rows = await this.prisma.$queryRaw<SymbolRow[]>`
        SELECT * FROM "library_symbols"
         WHERE ${Prisma.join(conditions, ' AND ')}
         ORDER BY "popularity" DESC, "title" ASC
         OFFSET ${offset} LIMIT ${query.limit + 1}`;
      const page = rows.slice(0, query.limit);
      return {
        items: await Promise.all(page.map((row) => this.tile(row))),
        nextCursor:
          rows.length > query.limit
            ? Buffer.from(String(offset + query.limit)).toString('base64url')
            : null,
      };
    });
  }

  detail(slug: string): Promise<LibrarySymbol> {
    return this.cached(`symbol:${slug}`, async () => {
      const row = await this.prisma.librarySymbol.findFirst({ where: { slug, published: true } });
      if (!row) throw notFound('Symbol');
      // Related links only to symbols that are live, in the order written.
      const live = await this.prisma.librarySymbol.findMany({
        where: { slug: { in: row.related }, published: true },
        select: { slug: true },
      });
      const liveSlugs = new Set(live.map((r) => r.slug));
      return {
        ...(await this.tile(row)),
        description: row.description,
        question: row.question,
        lenses: LibraryLensesSchema.parse(row.lenses),
        related: row.related.filter((s) => liveSlugs.has(s)),
      };
    });
  }
}
