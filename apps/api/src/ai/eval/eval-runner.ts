import { InterpretationContentSchema, type DreamDetails, type Lens } from '@dreamer/shared';
import type { AiUsageService } from '../ai-usage.service';
import { kieProvider, googleProvider, llmProviders } from '../ai.module';
import type { AppConfigService } from '../../config/app-config.service';
import { LlmError, type LlmProvider } from '../llm/llm.types';
import { MockLlmProvider } from '../llm/mock.provider';
import { promptVariables } from '../prompts/interpretation-context';
import type { PromptService } from '../prompts/prompt.service';
import { checkInterpretation, type EvalExpectation } from './eval-checks';
import type { EvalRow } from './eval-report';

export interface EvalDream {
  id: string;
  text: string;
  details?: DreamDetails | null;
  mainLens?: Lens;
  expect?: EvalExpectation;
}

/**
 * `kie:<model>,google:<model>,mock` -> providers. The provider part picks the
 * endpoint and key from env, the model part only the model name; without a
 * spec the configured primary and fallback are compared.
 */
export function evalTargets(config: AppConfigService, spec?: string): LlmProvider[] {
  if (!spec) return llmProviders(config);
  return spec
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const [provider, ...rest] = item.split(':');
      const model = rest.join(':') || undefined;
      if (provider === 'kie') return kieProvider(config, model);
      if (provider === 'google') return googleProvider(config, model);
      if (provider === 'mock') return new MockLlmProvider(0);
      throw new Error(`Unknown eval target "${item}" - use kie:<model>, google:<model> or mock`);
    });
}

export interface EvalRunOptions {
  dreams: EvalDream[];
  targets: LlmProvider[];
  promptVersions: string[];
  prompts: PromptService;
  usage: AiUsageService;
  concurrency?: number;
  onResult?: (row: EvalRow) => void;
}

/**
 * Every dream through every (model, prompt version), one call each. Calls the
 * provider directly - no retry, no fallback - so the numbers describe the
 * model and the prompt, not the resilience policy. Every call is billed to
 * AiUsage as `eval`.
 */
export async function runEval(options: EvalRunOptions): Promise<EvalRow[]> {
  const jobs = options.targets.flatMap((provider) =>
    options.promptVersions.flatMap((version) =>
      options.dreams.map((dream) => ({ provider, version, dream })),
    ),
  );
  const rows: EvalRow[] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const index = next++;
      rows[index] = await evaluate(options, jobs[index]!);
      options.onResult?.(rows[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, options.concurrency ?? 3) }, worker));
  return rows;
}

async function evaluate(
  { prompts, usage }: EvalRunOptions,
  { provider, version, dream }: { provider: LlmProvider; version: string; dream: EvalDream },
): Promise<EvalRow> {
  const prompt = prompts.render(
    'interpret',
    promptVariables({
      text: dream.text,
      mainLens: dream.mainLens ?? 'psychology',
      details: dream.details ?? null,
      history: [],
      recurringSymbols: [],
    }),
    version,
  );
  const base = {
    dreamId: dream.id,
    provider: provider.name,
    model: provider.model,
    promptVersion: version,
    expectNotes: dream.expect?.notes ?? null,
  };
  const started = Date.now();
  try {
    const result = await provider.structured(prompt, InterpretationContentSchema, 'interpretation');
    const check = checkInterpretation(result.value, dream.expect);
    const costUsd = await usage.record({
      kind: 'eval',
      provider: provider.name,
      model: provider.model,
      usage: result.usage,
      latencyMs: result.latencyMs,
      success: check.schemaValid,
      errorCode: check.schemaValid ? null : 'invalid_output',
    });
    const parsed = InterpretationContentSchema.safeParse(result.value);
    return {
      ...base,
      latencyMs: result.latencyMs,
      costUsd,
      error: null,
      check,
      content: parsed.success ? parsed.data : null,
    };
  } catch (error) {
    const failure =
      error instanceof LlmError ? error : new LlmError('unknown', (error as Error).message);
    const latencyMs = failure.latencyMs || Date.now() - started;
    const costUsd = await usage.record({
      kind: 'eval',
      provider: provider.name,
      model: provider.model,
      usage: failure.usage,
      latencyMs,
      success: false,
      errorCode: failure.failure,
    });
    // An answer in the wrong shape is a schema failure of the model, not an outage.
    if (failure.failure === 'invalid_output')
      return {
        ...base,
        latencyMs,
        costUsd,
        error: null,
        check: checkInterpretation(null, dream.expect),
        content: null,
      };
    return { ...base, latencyMs, costUsd, error: failure.failure, check: null, content: null };
  }
}
