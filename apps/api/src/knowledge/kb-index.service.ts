import { Injectable, Logger } from '@nestjs/common';
import { EmbeddingService } from '../ai/embeddings/embedding.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { searchFindings, type IndexedFinding, type SearchFacts } from './kb-search';

/** Bumped by `kb:embed` and admin edits; an index older than it reloads. */
export const KB_VERSION_KEY = 'kb:version';
const CHECK_EVERY_MS = 60_000;

/**
 * The knowledge base in memory (BE-17). A few thousand vectors are a few MB and a
 * full scan takes milliseconds, so there is no vector database: each process loads
 * the findings that are searchable - not hidden, embedded with the current model
 * and length - and reloads when the version in Redis moves.
 */
@Injectable()
export class KbIndexService {
  private readonly logger = new Logger(KbIndexService.name);
  private findings: IndexedFinding[] = [];
  private loadedVersion: string | null = null;
  private checkedAt = 0;
  private loading: Promise<void> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly embeddings: EmbeddingService,
  ) {}

  /** Findings found for a query text, best first. The text goes to the embedding model, never to logs. */
  async search(
    text: string,
    facts: SearchFacts,
    k: number,
    ctx: { userId?: string | null; dreamId?: string | null },
  ): Promise<IndexedFinding[]> {
    await this.fresh();
    if (!this.findings.length) return [];
    const [query] = await this.embeddings.embed([text], 'RETRIEVAL_QUERY', {
      kind: 'interpret',
      ...ctx,
    });
    return searchFindings(this.findings, query!, facts, k);
  }

  get size(): number {
    return this.findings.length;
  }

  private async fresh(): Promise<void> {
    if (Date.now() - this.checkedAt < CHECK_EVERY_MS && this.loadedVersion !== null) return;
    this.loading ??= this.reloadIfChanged().finally(() => (this.loading = null));
    await this.loading;
  }

  private async reloadIfChanged(): Promise<void> {
    this.checkedAt = Date.now();
    const version = (await this.redis.client.get(KB_VERSION_KEY)) ?? '0';
    if (version === this.loadedVersion) return;
    const rows = await this.prisma.kbFinding.findMany({
      where: { status: { not: 'hidden' }, embeddingModel: this.embeddings.model },
      include: {
        source: {
          select: { title: true, year: true, journal: true, url: true, doi: true, citedBy: true },
        },
      },
    });
    this.findings = rows
      .filter((r) => r.embedding.length === this.embeddings.dim)
      .map((r) => ({
        id: r.id,
        claim: r.claim,
        population: r.population,
        method: r.method,
        domain: r.domain,
        topics: r.topics,
        conditions: r.conditions,
        symbols: r.symbols,
        appUse: r.appUse,
        strength: r.strength,
        vector: r.embedding,
        source: r.source,
      }));
    this.loadedVersion = version;
    this.logger.log(`Knowledge base index: ${this.findings.length} findings (version ${version})`);
  }
}
