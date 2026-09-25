import { InterpretationContentSchema } from '@dreamer/shared';
import { describe, expect, it, vi } from 'vitest';
import type { AiUsageService, UsageRecord } from '../ai-usage.service';
import { LlmService } from './llm.service';
import { LlmError, type LlmProvider } from './llm.types';
import { MockLlmProvider } from './mock.provider';

const valid = new MockLlmProvider(0).build('I was flying over a lake');
const usage = { inputTokens: 10, outputTokens: 20, credits: null };
const prompt = { system: 's', user: 'u' };
const ctx = { kind: 'interpret' as const, userId: 'u1', dreamId: 'd1' };

function provider(
  name: string,
  behaviours: Array<'ok' | 'invalid' | 'timeout' | '429'>,
): LlmProvider & { calls: number } {
  const p = {
    name,
    model: `${name}-model`,
    calls: 0,
    async structured() {
      const next = behaviours[Math.min(p.calls, behaviours.length - 1)];
      p.calls += 1;
      if (next === 'ok') return { value: valid, usage, latencyMs: 5 };
      if (next === 'invalid') return { value: { title: 'x' }, usage, latencyMs: 5 };
      throw new LlmError(next === 'timeout' ? 'timeout' : 'rate_limited', String(next), usage, 5);
    },
    async stream() {
      throw new Error('unused');
    },
  };
  return p;
}

function recorder() {
  const records: UsageRecord[] = [];
  return {
    records,
    service: {
      record: vi.fn(async (r: UsageRecord) => (records.push(r), 0.01)),
    } as unknown as AiUsageService,
  };
}

describe('LlmService', () => {
  it('uses the primary when it answers', async () => {
    const kie = provider('kie', ['ok']);
    const google = provider('google', ['ok']);
    const { service, records } = recorder();
    const out = await new LlmService([kie, google], service).structured(
      prompt,
      InterpretationContentSchema,
      'interpretation',
      ctx,
    );
    expect(out).toMatchObject({ provider: 'kie', usedFallback: false, costUsd: 0.01 });
    expect(google.calls).toBe(0);
    expect(records).toEqual([
      expect.objectContaining({
        provider: 'kie',
        success: true,
        userId: 'u1',
        dreamId: 'd1',
        kind: 'interpret',
      }),
    ]);
  });

  it('asks the same provider once more after an invalid answer', async () => {
    const kie = provider('kie', ['invalid', 'ok']);
    const google = provider('google', ['ok']);
    const { service, records } = recorder();
    const out = await new LlmService([kie, google], service).structured(
      prompt,
      InterpretationContentSchema,
      'interpretation',
      ctx,
    );
    expect(out.provider).toBe('kie');
    expect(records.map((r) => [r.provider, r.success, r.errorCode ?? null])).toEqual([
      ['kie', false, 'invalid_output'],
      ['kie', true, null],
    ]);
    expect(out.costUsd).toBeCloseTo(0.02);
  });

  it('falls back after two invalid answers, or at once on a timeout or 429', async () => {
    for (const primary of [['invalid', 'invalid'], ['timeout'], ['429']] as const) {
      const kie = provider('kie', [...primary]);
      const google = provider('google', ['ok']);
      const { service } = recorder();
      const out = await new LlmService([kie, google], service).structured(
        prompt,
        InterpretationContentSchema,
        'interpretation',
        ctx,
      );
      expect(out).toMatchObject({ provider: 'google', usedFallback: true });
      expect(kie.calls).toBe(primary[0] === 'invalid' ? 2 : 1);
    }
  });

  it('gives up with PROVIDER_UNAVAILABLE when every provider fails, having billed every attempt', async () => {
    const { service, records } = recorder();
    await expect(
      new LlmService(
        [provider('kie', ['timeout']), provider('google', ['429'])],
        service,
      ).structured(prompt, InterpretationContentSchema, 'x', ctx),
    ).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(records).toHaveLength(2);
    expect(records.every((r) => !r.success)).toBe(true);
  });

  it('restarts a stream on the fallback and tells the listener', async () => {
    const kie: LlmProvider = {
      name: 'kie',
      model: 'm',
      structured: vi.fn(),
      async stream(_p, onDelta) {
        onDelta('Half a ');
        throw new LlmError('server_error', 'dropped');
      },
    };
    const google: LlmProvider = {
      name: 'google',
      model: 'g',
      structured: vi.fn(),
      async stream(_p, onDelta) {
        onDelta('Whole text.');
        return { value: 'Whole text.', usage, latencyMs: 1 };
      },
    };
    const events: string[] = [];
    const out = await new LlmService([kie, google], recorder().service).stream(
      prompt,
      (d) => events.push(d),
      () => events.push('<restart>'),
      ctx,
    );
    expect(events).toEqual(['Half a ', '<restart>', 'Whole text.']);
    expect(out).toMatchObject({ value: 'Whole text.', provider: 'google', usedFallback: true });
  });
});

describe('LlmService with kie.ai down (real providers, local endpoints)', () => {
  it('keeps interpreting through Google AI Studio', async () => {
    const { fakeOpenAi, textResponse } = await import('../../../test/fake-openai');
    const { OpenAiCompatibleProvider } = await import('./openai-compatible.provider');
    const google = await fakeOpenAi();
    google.reply({
      json: textResponse(JSON.stringify(valid), {
        usage: { prompt_tokens: 1, completion_tokens: 1 },
      }),
    });
    try {
      const common = { apiKey: 'k', reasoningEffort: 'none' as const, timeoutMs: 2000 };
      const kie = new OpenAiCompatibleProvider({
        ...common,
        name: 'kie',
        baseURL: 'http://127.0.0.1:9/v1',
        model: 'gemini',
        structuredMode: 'tools',
      });
      const studio = new OpenAiCompatibleProvider({
        ...common,
        name: 'google',
        baseURL: google.baseURL,
        model: 'gemini',
        structuredMode: 'jsonSchema',
      });
      const { service, records } = recorder();
      const out = await new LlmService([kie, studio], service).structured(
        prompt,
        InterpretationContentSchema,
        'interpretation',
        ctx,
      );
      expect(out).toMatchObject({ provider: 'google', usedFallback: true });
      expect(records.map((r) => [r.provider, r.success])).toEqual([
        ['kie', false],
        ['google', true],
      ]);
      expect(records[0]?.errorCode).toBe('network');
    } finally {
      await google.close();
    }
  });
});
