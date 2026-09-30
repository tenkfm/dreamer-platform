import { describe, expect, it } from 'vitest';
import type { AppConfigService } from '../config/app-config.service';
import { llmProviders } from './ai.module';

function config(env: Record<string, unknown>) {
  const values: Record<string, unknown> = {
    KIE_API_KEY: 'k',
    KIE_LLM_BASE_URL: 'https://api.kie.ai/gemini/v1',
    KIE_LLM_MODEL: 'gemini-3-6-flash',
    KIE_LLM_PROTOCOL: 'gemini',
    KIE_LLM_TIMEOUT_MS: 40_000,
    GOOGLE_AI_STUDIO_API_KEY: 'g',
    GOOGLE_AI_STUDIO_BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    GEMINI_FALLBACK_MODEL: 'gemini-3.6-flash',
    LLM_TIMEOUT_MS: 25_000,
    LLM_REASONING_EFFORT: 'low',
    LLM_PRIMARY: 'google',
    ...env,
  };
  return {
    get: (k: string) => values[k],
    isProduction: false,
    warnIfMissing: (_what: string, ...keys: string[]) => keys.every((k) => !!values[k]),
  } as unknown as AppConfigService;
}

const timeoutOf = (p: unknown) => (p as { options: { timeoutMs: number } }).options.timeoutMs;

describe('llmProviders', () => {
  it('asks Google first by default, kie.ai as the fallback with its own longer timeout', () => {
    const providers = llmProviders(config({}));
    expect(providers.map((p) => p.name)).toEqual(['google', 'kie']);
    expect(timeoutOf(providers[0])).toBe(25_000);
    expect(timeoutOf(providers[1])).toBe(40_000);
  });

  it('LLM_PRIMARY=kie turns the order around', () => {
    expect(llmProviders(config({ LLM_PRIMARY: 'kie' })).map((p) => p.name)).toEqual([
      'kie',
      'google',
    ]);
  });

  it('uses whichever is configured, the mock when none is', () => {
    expect(llmProviders(config({ GOOGLE_AI_STUDIO_API_KEY: '' })).map((p) => p.name)).toEqual([
      'kie',
    ]);
    expect(
      llmProviders(config({ GOOGLE_AI_STUDIO_API_KEY: '', KIE_API_KEY: '' })).map((p) => p.name),
    ).toEqual(['mock']);
  });
});
