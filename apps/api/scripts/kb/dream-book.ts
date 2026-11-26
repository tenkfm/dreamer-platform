import 'reflect-metadata';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { LlmService } from '../../src/ai/llm/llm.service';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext } from '../eval/common';
import { RAW_DIR, arg, readJsonl } from './common';
import type { MillerEntry } from './parse-miller';

/**
 * BE-17.4: Miller's 1901 dictionary rewritten for the Dream book lens (paid, run on purpose).
 *
 *   GEMINI_FALLBACK_MODEL=gemini-3.6-flash pnpm --filter @dreamer/api kb:dream-book [--concurrency=8] [--limit=N]
 *
 * Reads raw/miller_entries.jsonl, appends to raw/dream-book.jsonl (resumable by
 * heading). Entries that speak of people by race, religion or nation are dropped
 * whole - by a keyword screen first, then by the model - never softened.
 */
const OFFENSIVE =
  /\b(negro(es)?|darkies?|jews?|jewess|jewish|gyps(y|ies)|chinam[ae]n|mulatto|savages?|indians?|turks?|heathens?)\b/i;

const OutputSchema = z.object({
  drop: z.boolean(),
  symbol: z.string(),
  synonyms: z.array(z.string()),
  variants: z.array(z.object({ condition: z.string(), meaning: z.string() })),
  summary: z.string(),
});

async function main(): Promise<void> {
  const out = resolve(RAW_DIR, 'dream-book.jsonl');
  const done = new Set(
    existsSync(out)
      ? readFileSync(out, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => (JSON.parse(l) as { heading: string }).heading)
      : [],
  );
  const limit = arg('limit') ? Number(arg('limit')) : Infinity;
  const entries = readJsonl<MillerEntry>(resolve(RAW_DIR, 'miller_entries.jsonl'))
    .filter((e) => !done.has(e.heading))
    .slice(0, limit);
  console.log(`${entries.length} entries to go (${done.size} done)`);

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');

  let finished = 0;
  let dropped = 0;
  let failed = 0;
  const queue = [...entries];
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      try {
        let row: Record<string, unknown>;
        if (OFFENSIVE.test(entry.heading) || OFFENSIVE.test(entry.text))
          row = { heading: entry.heading, drop: true, reason: 'keyword' };
        else {
          const { value } = await llm.structured(
            prompts.render('kb-dream-book', { heading: entry.heading, text: entry.text }, 'v1'),
            OutputSchema,
            'kb_dream_book',
            { kind: 'kb' },
          );
          row = { heading: entry.heading, ...value, reason: value.drop ? 'model' : null };
        }
        if (row.drop) dropped++;
        appendFileSync(out, JSON.stringify(row) + '\n');
      } catch {
        failed++;
      }
      if (++finished % 200 === 0)
        console.log(`${finished}/${entries.length}, ${dropped} dropped, ${failed} failed`);
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 8) }, worker));
  console.log(
    `done: ${finished - failed} written (${dropped} dropped), ${failed} failed (run again to retry)`,
  );
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
