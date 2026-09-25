import type { AiPrices } from '../config/env.schema';
import type { LlmUsage } from './llm/llm.types';

/**
 * Dollar cost of one call, from the price table in AI_PRICES (never
 * hardcoded). Credits win when the provider reports them - that is what kie.ai
 * actually bills; otherwise tokens times the model's per-million price; else a
 * flat per-call price. Unknown -> 0 with `priced: false`, so a missing price
 * shows up in reports instead of silently looking free.
 */
export function costUsd(
  prices: AiPrices,
  model: string,
  usage: LlmUsage,
): { usd: number; priced: boolean } {
  if (usage.credits !== null && prices.kieCreditUsd !== undefined) {
    return { usd: round(usage.credits * prices.kieCreditUsd), priced: true };
  }
  const table = prices.models[model];
  if (table && (usage.inputTokens !== null || usage.outputTokens !== null)) {
    const usd =
      ((usage.inputTokens ?? 0) * table.inputPerMTok +
        (usage.outputTokens ?? 0) * table.outputPerMTok) /
      1_000_000;
    return { usd: round(usd), priced: true };
  }
  const flat = prices.perCall[model];
  if (flat !== undefined) return { usd: flat, priced: true };
  return { usd: 0, priced: false };
}

const round = (usd: number) => Math.round(usd * 1_000_000) / 1_000_000;
