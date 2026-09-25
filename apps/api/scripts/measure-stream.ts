import 'reflect-metadata';
import { InterpretationContentSchema, type Lens } from '@dreamer/shared';
import { LlmService } from '../src/ai/llm/llm.service';
import { promptVariables } from '../src/ai/prompts/interpretation-context';
import { PromptService } from '../src/ai/prompts/prompt.service';
import { percentile } from '../src/ai/eval/eval-report';
import { arg, bootContext, loadDreams, stamp, writeReport } from './eval/common';

/**
 * BE-03.4: which streaming scheme gets the first words on screen sooner.
 *
 *   parallel   - the main lens streamed by its own call, next to the structured
 *                call (LLM_STREAM_MAIN_LENS=true). First text = first delta.
 *   structured - one structured call; the app sees text only with `ready`.
 *
 *   pnpm --filter @dreamer/api measure:stream [--limit=10] [--lens=psychology]
 *
 * Calls the configured providers for real (costs money, recorded in AiUsage as
 * `eval`). Prints ids and timings only - never the texts.
 */
interface Sample {
  id: string;
  mode: 'parallel' | 'structured';
  firstTextMs: number | null;
  totalMs: number;
  ok: boolean;
}

async function main(): Promise<void> {
  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  const lens = (arg('lens') ?? 'psychology') as Lens;
  const { source, dreams } = loadDreams(Number(arg('limit') ?? 10));
  if (llm.primary.name === 'mock')
    console.warn('No provider keys: measuring the mock provider, the numbers mean nothing.');
  console.log(
    `${dreams.length} dreams from ${source}, provider ${llm.primary.name}/${llm.primary.model}`,
  );

  const samples: Sample[] = [];
  for (const dream of dreams) {
    const vars = promptVariables({
      text: dream.text,
      mainLens: lens,
      details: dream.details ?? null,
      history: [],
      recurringSymbols: [],
    });
    const ctx = { kind: 'eval' as const };

    // Parallel: both calls at once, as the worker does.
    let started = Date.now();
    let firstText: number | null = null;
    const [streamed, structured] = await Promise.allSettled([
      llm.stream(
        prompts.render('interpret-main-lens', vars),
        () => (firstText ??= Date.now() - started),
        () => undefined,
        ctx,
      ),
      llm.structured(
        prompts.render('interpret', vars),
        InterpretationContentSchema,
        'interpretation',
        ctx,
      ),
    ]);
    samples.push({
      id: dream.id,
      mode: 'parallel',
      firstTextMs: firstText,
      totalMs: Date.now() - started,
      ok: streamed.status === 'fulfilled' && structured.status === 'fulfilled',
    });

    // Structured only: the first text arrives with the finished interpretation.
    started = Date.now();
    const only = await llm
      .structured(
        prompts.render('interpret', vars),
        InterpretationContentSchema,
        'interpretation',
        ctx,
      )
      .then(
        () => true,
        () => false,
      );
    const total = Date.now() - started;
    samples.push({
      id: dream.id,
      mode: 'structured',
      firstTextMs: only ? total : null,
      totalMs: total,
      ok: only,
    });
    process.stdout.write('.');
  }
  process.stdout.write('\n');

  const rows = (['parallel', 'structured'] as const).map((mode) => {
    const of = samples.filter((s) => s.mode === mode);
    const first = of.flatMap((s) => (s.firstTextMs === null ? [] : [s.firstTextMs]));
    const total = of.map((s) => s.totalMs);
    return {
      mode,
      runs: of.length,
      failed: of.filter((s) => !s.ok).length,
      firstP50: percentile(first, 50),
      firstP75: percentile(first, 75),
      totalP50: percentile(total, 50),
      totalP75: percentile(total, 75),
    };
  });
  console.table(rows);
  const path = writeReport(
    `stream-${stamp()}.json`,
    JSON.stringify(
      { provider: llm.primary.name, model: llm.primary.model, lens, rows, samples },
      null,
      2,
    ),
  );
  console.log(`Report: ${path}`);
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
