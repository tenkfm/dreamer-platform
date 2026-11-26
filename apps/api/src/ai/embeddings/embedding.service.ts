import { Inject, Injectable } from '@nestjs/common';
import type { AiKind } from '@prisma/client';
import { AiUsageService } from '../ai-usage.service';
import type { EmbeddingProvider, EmbeddingTask } from './embedding.types';

export const EMBEDDING_PROVIDER = Symbol('EMBEDDING_PROVIDER');

/**
 * Text -> vectors for the knowledge base search (BE-17). One `ai_usage` row per
 * call. Gemini's embedding API reports no token count, so input tokens are
 * estimated (characters / 4) - good enough for the cost report, marked as such
 * in docs/ai.md.
 */
@Injectable()
export class EmbeddingService {
  constructor(
    @Inject(EMBEDDING_PROVIDER) private readonly provider: EmbeddingProvider,
    private readonly usage: AiUsageService,
  ) {}

  get model(): string {
    return this.provider.model;
  }

  get dim(): number {
    return this.provider.dim;
  }

  get isMock(): boolean {
    return this.provider.name === 'mock';
  }

  async embed(
    texts: string[],
    task: EmbeddingTask,
    ctx: { kind: AiKind; userId?: string | null; dreamId?: string | null },
  ): Promise<number[][]> {
    if (!texts.length) return [];
    const started = Date.now();
    const inputTokens = Math.ceil(texts.reduce((n, t) => n + t.length, 0) / 4);
    const record = (success: boolean) =>
      this.usage.record({
        ...ctx,
        provider: this.provider.name,
        model: this.provider.model,
        usage: { inputTokens, outputTokens: 0, credits: null },
        latencyMs: Date.now() - started,
        success,
        errorCode: success ? null : 'embedding_failed',
      });
    try {
      const vectors = await this.provider.embed(texts, task);
      await record(true);
      return vectors;
    } catch (error) {
      await record(false);
      throw error;
    }
  }
}
