import 'reflect-metadata';
import { AiUsageService } from '../src/ai/ai-usage.service';
import { renderSummary, summarize, toCsv } from '../src/ai/eval/eval-report';
import { evalTargets, runEval } from '../src/ai/eval/eval-runner';
import { PromptService } from '../src/ai/prompts/prompt.service';
import { AppConfigService } from '../src/config/app-config.service';
import { arg, bootContext, loadDreams, stamp, writeReport } from './eval/common';

/**
 * BE-03.5: the reference dreams through a list of models and prompt versions.
 *
 *   pnpm eval                                   configured primary + fallback, current prompt
 *   pnpm eval --models=kie:<model>,google:<model> --prompts=v1,v2 [--limit=10] [--concurrency=3]
 *
 * Writes to apps/api/eval/reports/ (git-ignored): `<stamp>.csv` for the manual
 * rating (every lens in full, empty rating column) and `<stamp>.md` with schema
 * validity, length, medical wording, safety, latency p50/p95 and cost. Real
 * calls cost money and are recorded in AiUsage as `eval`. The console gets ids
 * and numbers only, never dream texts.
 */
async function main(): Promise<void> {
  const app = await bootContext();
  const config = app.get(AppConfigService);
  const prompts = app.get(PromptService);
  const targets = evalTargets(config, arg('models'));
  const promptVersions = (arg('prompts') ?? prompts.version()).split(',').map((v) => v.trim());
  const { source, dreams } = loadDreams(arg('limit') ? Number(arg('limit')) : undefined);

  if (targets.some((t) => t.name === 'mock'))
    console.warn('The mock provider is in the run: its rows say nothing about quality.');
  console.log(
    `${dreams.length} dreams x ${targets.map((t) => `${t.name}/${t.model}`).join(', ')} x prompts ${promptVersions.join(', ')}`,
  );

  const rows = await runEval({
    dreams,
    targets,
    promptVersions,
    prompts,
    usage: app.get(AiUsageService),
    concurrency: Number(arg('concurrency') ?? 3),
    onResult: (row) => process.stdout.write(row.error ? 'E' : row.check?.autoPass ? '.' : 'x'),
  });
  process.stdout.write('\n');

  const summaries = summarize(rows);
  const name = `eval-${stamp()}`;
  const markdown = renderSummary(summaries, {
    source,
    date: new Date().toISOString().slice(0, 10),
  });
  const csv = writeReport(`${name}.csv`, toCsv(rows));
  const md = writeReport(`${name}.md`, markdown);
  console.log(`\n${markdown}`);
  console.log(`CSV for rating: ${csv}\nSummary: ${md}`);
  await app.close();
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
