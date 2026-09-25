import { Injectable, Logger } from '@nestjs/common';
import type { AiKind, Prisma } from '@prisma/client';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import type { LlmUsage } from './llm/llm.types';
import { costUsd } from './pricing';

export interface UsageRecord {
  userId?: string | null;
  dreamId?: string | null;
  kind: AiKind;
  provider: string;
  model: string;
  usage: LlmUsage;
  latencyMs: number;
  success: boolean;
  errorCode?: string | null;
}

/**
 * One AiUsage row per provider call - successful or not, because a failed
 * call is billed too. The dollar cost comes from AI_PRICES; a model without a
 * price is recorded at 0 and warned about once.
 */
@Injectable()
export class AiUsageService {
  private readonly logger = new Logger(AiUsageService.name);
  private readonly unpriced = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  cost(model: string, usage: LlmUsage): number {
    const { usd, priced } = costUsd(this.config.get('AI_PRICES'), model, usage);
    if (!priced && model !== 'mock-interpreter' && !this.unpriced.has(model)) {
      this.unpriced.add(model);
      this.logger.warn(`No price for model "${model}" in AI_PRICES - its cost is recorded as 0`);
    }
    return usd;
  }

  async record(entry: UsageRecord): Promise<number> {
    const usd = this.cost(entry.model, entry.usage);
    await this.prisma.aiUsage.create({
      data: {
        userId: entry.userId ?? null,
        dreamId: entry.dreamId ?? null,
        kind: entry.kind,
        provider: entry.provider,
        model: entry.model,
        inputTokens: entry.usage.inputTokens,
        outputTokens: entry.usage.outputTokens,
        credits: entry.usage.credits as Prisma.Decimal | number | null,
        costUsd: usd,
        latencyMs: Math.round(entry.latencyMs),
        success: entry.success,
        errorCode: entry.errorCode ?? null,
      },
    });
    return usd;
  }
}
