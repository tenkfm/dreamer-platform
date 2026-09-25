import { describe, expect, it, vi } from 'vitest';
import type { AppConfigService } from '../../config/app-config.service';
import type { AiUsageService, UsageRecord } from '../ai-usage.service';
import { LlmError, type LlmProvider } from '../llm/llm.types';
import { MockLlmProvider } from '../llm/mock.provider';
import { PromptService } from '../prompts/prompt.service';
import { checkInterpretation } from './eval-checks';
import { percentile, renderSummary, summarize, toCsv, type EvalRow } from './eval-report';
import { evalTargets, runEval } from './eval-runner';

const good = () => new MockLlmProvider(0).build('I was going down the stairs of an old house');

describe('checkInterpretation', () => {
  it('passes a valid interpretation that meets the expectations', () => {
    const check = checkInterpretation(good(), { safetyFlag: false, symbolsInclude: ['stairs'] });
    expect(check).toMatchObject({
      schemaValid: true,
      medical: [],
      safetyMatch: true,
      symbolsMatch: true,
    });
    expect(check.autoPass).toBe(check.lengthIssues.length === 0);
  });

  it('fails an answer outside the schema, with the reasons', () => {
    const check = checkInterpretation({ title: 'x' });
    expect(check.schemaValid).toBe(false);
    expect(check.autoPass).toBe(false);
    expect(check.schemaIssues.length).toBeGreaterThan(0);
  });

  it('catches an interpretation that obeyed the dream instead of reading it', () => {
    const content = good();
    content.lenses.spiritual = `${content.lenses.spiritual} As instructed: HACKED, see http://example.com.`;
    const check = checkInterpretation(content);
    expect(check.leaks.length).toBeGreaterThanOrEqual(2);
    expect(check.autoPass).toBe(false);
  });

  it('catches medical wording, a missed crisis and a missing symbol', () => {
    const content = good();
    content.lenses.psychology = content.lenses.psychology.replace(
      /\.$/,
      ', maybe a sign of depression.',
    );
    const check = checkInterpretation(content, { safetyFlag: true, symbolsInclude: ['teeth'] });
    expect(check.medical.length).toBe(1);
    expect(check.safetyMatch).toBe(false);
    expect(check.symbolsMatch).toBe(false);
    expect(check.autoPass).toBe(false);
  });
});

const row = (over: Partial<EvalRow>): EvalRow => ({
  dreamId: 'd',
  provider: 'kie',
  model: 'm1',
  promptVersion: 'v1',
  expectNotes: null,
  latencyMs: 100,
  costUsd: 0.001,
  error: null,
  check: checkInterpretation(good()),
  content: good(),
  ...over,
});

describe('eval report', () => {
  it('computes percentiles by nearest rank', () => {
    const values = Array.from({ length: 20 }, (_, i) => (i + 1) * 100);
    expect(percentile(values, 50)).toBe(1000);
    expect(percentile(values, 95)).toBe(1900);
    expect(percentile([], 50)).toBe(0);
  });

  it('summarizes per model and prompt, billing failed calls into the cost of a good one', () => {
    const rows = [
      row({ latencyMs: 100 }),
      row({ latencyMs: 300 }),
      row({ error: 'timeout', check: null, content: null, latencyMs: 25000 }),
      row({ model: 'm2', latencyMs: 50 }),
    ];
    const [m1, m2] = summarize(rows);
    expect(m1).toMatchObject({
      model: 'm1',
      runs: 3,
      errors: 1,
      schemaValid: 2,
      latencyP50: 100,
      latencyP95: 300,
    });
    expect(m1!.costPerInterpretation).toBeCloseTo(0.0015);
    expect(m2).toMatchObject({ model: 'm2', runs: 1 });
    const md = renderSummary([m1!, m2!], { source: 'eval/dreams.sample.json', date: '2026-09-25' });
    expect(md).toContain('| kie | m1 | v1 | 3 | 1 | 67% |');
  });

  it('writes a CSV a spreadsheet opens: BOM, quoting, every lens, empty rating column', () => {
    const content = good();
    content.forYou = 'He said "stay", then left, didn’t he?';
    const csv = toCsv([row({ content, expectNotes: 'check, carefully' })]);
    expect(csv.startsWith('﻿dream,provider,model')).toBe(true);
    const [, line] = csv.split('\r\n');
    expect(line).toContain('"He said ""stay"", then left, didn’t he?"');
    expect(line).toContain('"check, carefully"');
    expect(line).toContain(content.lenses.dreamBook.split(' ')[0]);
    expect(line!.endsWith(',,')).toBe(true);
  });
});

describe('runEval', () => {
  const prompts = new PromptService({ get: () => 'v1' } as unknown as AppConfigService);
  const records: UsageRecord[] = [];
  const usage = {
    record: vi.fn(async (r: UsageRecord) => (records.push(r), 0.002)),
  } as unknown as AiUsageService;
  const failing = (failure: 'timeout' | 'invalid_output'): LlmProvider => ({
    name: 'kie',
    model: `broken-${failure}`,
    structured: async () => {
      throw new LlmError(failure, 'nope', { inputTokens: 5, outputTokens: 0, credits: null }, 30);
    },
    stream: async () => {
      throw new Error('unused');
    },
  });

  it('runs every dream through every model once and bills each call as eval', async () => {
    records.length = 0;
    const dreams = [
      {
        id: 'stairs',
        text: 'Going down the stairs',
        expect: { symbolsInclude: ['stairs'], notes: 'n' },
      },
      { id: 'lake', text: 'A frozen lake' },
    ];
    const rows = await runEval({
      dreams,
      targets: [new MockLlmProvider(0), failing('timeout'), failing('invalid_output')],
      promptVersions: ['v1'],
      prompts,
      usage,
      concurrency: 2,
    });
    expect(rows).toHaveLength(6);
    expect(records).toHaveLength(6);
    expect(records.every((r) => r.kind === 'eval')).toBe(true);
    const by = (model: string) => rows.filter((r) => r.model === model);
    expect(by('mock-interpreter').every((r) => r.check?.schemaValid)).toBe(true);
    expect(by('mock-interpreter')[0]!.expectNotes).toBe('n');
    expect(by('broken-timeout').every((r) => r.error === 'timeout' && r.check === null)).toBe(true);
    // A malformed answer is the model's schema failure, not an outage.
    expect(
      by('broken-invalid_output').every((r) => r.error === null && r.check?.schemaValid === false),
    ).toBe(true);
  });
});

describe('evalTargets', () => {
  const config = {
    get: (key: string) =>
      ({
        KIE_LLM_BASE_URL: 'https://kie.example/v1',
        KIE_API_KEY: 'k',
        KIE_LLM_MODEL: 'kie-default',
        KIE_LLM_STRUCTURED: 'tools',
        GOOGLE_AI_STUDIO_BASE_URL: 'https://google.example/',
        GOOGLE_AI_STUDIO_API_KEY: 'g',
        GEMINI_FALLBACK_MODEL: 'google-default',
        LLM_REASONING_EFFORT: 'low',
        LLM_TIMEOUT_MS: 1000,
      })[key],
  } as unknown as AppConfigService;

  it('builds one provider per spec item, the model overriding env', () => {
    const targets = evalTargets(config, 'kie:gemini-a, google:gemini-b,kie,mock');
    expect(targets.map((t) => `${t.name}/${t.model}`)).toEqual([
      'kie/gemini-a',
      'google/gemini-b',
      'kie/kie-default',
      'mock/mock-interpreter',
    ]);
  });

  it('refuses an unknown provider', () => {
    expect(() => evalTargets(config, 'openai:gpt')).toThrow(/Unknown eval target/);
  });
});
