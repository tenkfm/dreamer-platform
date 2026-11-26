import 'reflect-metadata';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LlmService } from '../../src/ai/llm/llm.service';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext } from '../eval/common';
import { RAW_DIR, arg, readJsonl, writeText } from './common';
import { extractFindings, type Screened } from './findings';

/**
 * BE-17: finding cards for every usable paper (paid, run on purpose).
 *
 *   GEMINI_FALLBACK_MODEL=gemini-3.6-flash pnpm --filter @dreamer/api kb:extract-all [--tag=full] [--prompt=v2] [--concurrency=8]
 *
 * Appends to raw/findings.<tag>.jsonl as it goes and records each finished paper in
 * raw/findings.<tag>.done, so a stopped run continues where it stopped. A paper with
 * no finding is finished too. Next step: kb:verify-findings.
 */
async function main(): Promise<void> {
  const tag = arg('tag') ?? 'full';
  const version = arg('prompt') ?? 'v2';
  const out = resolve(RAW_DIR, `findings.${tag}.jsonl`);
  const doneFile = resolve(RAW_DIR, `findings.${tag}.done`);
  const done = new Set(
    existsSync(doneFile) ? readFileSync(doneFile, 'utf8').split('\n').filter(Boolean) : [],
  );
  const papers = readJsonl<Screened>(resolve(RAW_DIR, 'papers.screened.jsonl')).filter(
    (p) => p.abstract && p.abstract.split(/\s+/).length >= 40 && !done.has(p.openalex_id),
  );
  console.log(`${papers.length} papers to go (${done.size} done)`);

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');

  let cards = 0;
  let failed = 0;
  let finished = 0;
  const queue = [...papers];
  const worker = async () => {
    for (let paper = queue.shift(); paper; paper = queue.shift()) {
      try {
        const found = await extractFindings(llm, prompts, paper, version);
        if (found.length)
          appendFileSync(out, found.map((c) => JSON.stringify(c)).join('\n') + '\n');
        appendFileSync(doneFile, `${paper.openalex_id}\n`);
        cards += found.length;
      } catch {
        // Left out of the done file: the next run tries it again.
        failed++;
      }
      if (++finished % 100 === 0)
        console.log(`${finished}/${papers.length}: ${cards} cards, ${failed} failed`);
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 8) }, worker));
  console.log(
    `done: ${cards} new cards from ${finished - failed} papers, ${failed} failed (run again to retry)`,
  );
  writeText(
    resolve(RAW_DIR, `findings.${tag}.last-run.json`),
    JSON.stringify({ cards, failed, finished }),
  );
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
