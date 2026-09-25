import type { LlmUsage } from './llm.types';

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * Usage out of a raw chat-completions response, whatever the provider:
 * kie.ai sends Gemini's `usageMetadata` and `credits_consumed`; Google AI
 * Studio and OpenAI send `usage.prompt_tokens / completion_tokens`.
 */
export function usageFromRaw(
  raw: unknown,
  fallback?: { input_tokens?: number; output_tokens?: number },
): LlmUsage {
  const r = (raw ?? {}) as Record<string, unknown>;
  const meta = (r.usageMetadata ?? r.usage_metadata ?? {}) as Record<string, unknown>;
  const usage = (r.usage ?? {}) as Record<string, unknown>;
  return {
    inputTokens:
      num(meta.promptTokenCount) ?? num(usage.prompt_tokens) ?? num(fallback?.input_tokens),
    outputTokens:
      num(meta.candidatesTokenCount) ??
      num(usage.completion_tokens) ??
      num(fallback?.output_tokens),
    credits:
      num(r.credits_consumed) ??
      num((r.data as Record<string, unknown> | undefined)?.credits_consumed),
  };
}
