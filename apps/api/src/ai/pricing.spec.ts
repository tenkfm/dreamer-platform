import { describe, expect, it } from 'vitest';
import { costUsd } from './pricing';
import { usageFromRaw } from './llm/usage';

const prices = {
  models: { 'gemini-3.6-flash': { inputPerMTok: 0.3, outputPerMTok: 2.5 } },
  kieCreditUsd: 0.005,
  perCall: { 'nano-banana': 0.02 },
};

describe('costUsd', () => {
  it('prices kie credits first, then tokens, then a flat per-call price', () => {
    expect(
      costUsd(prices, 'gemini-3.6-flash', { inputTokens: 1000, outputTokens: 1000, credits: 2 }),
    ).toEqual({ usd: 0.01, priced: true });
    expect(
      costUsd(prices, 'gemini-3.6-flash', {
        inputTokens: 1_000_000,
        outputTokens: 100_000,
        credits: null,
      }),
    ).toEqual({ usd: 0.55, priced: true });
    expect(
      costUsd(prices, 'nano-banana', { inputTokens: null, outputTokens: null, credits: null }),
    ).toEqual({ usd: 0.02, priced: true });
  });

  it('says when it does not know a price', () => {
    expect(
      costUsd({ models: {}, perCall: {} }, 'unknown', {
        inputTokens: 5,
        outputTokens: 5,
        credits: 1,
      }),
    ).toEqual({ usd: 0, priced: false });
  });
});

describe('usageFromRaw', () => {
  it('reads Gemini usageMetadata, kie credits and OpenAI usage', () => {
    expect(
      usageFromRaw({
        usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 7 },
        credits_consumed: 0.4,
      }),
    ).toEqual({ inputTokens: 5, outputTokens: 7, credits: 0.4 });
    expect(usageFromRaw({ usage: { prompt_tokens: 3, completion_tokens: 4 } })).toEqual({
      inputTokens: 3,
      outputTokens: 4,
      credits: null,
    });
    expect(usageFromRaw(undefined, { input_tokens: 1, output_tokens: 2 })).toEqual({
      inputTokens: 1,
      outputTokens: 2,
      credits: null,
    });
  });
});
