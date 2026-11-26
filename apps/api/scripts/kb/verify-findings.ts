import 'reflect-metadata';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { LlmService } from '../../src/ai/llm/llm.service';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext } from '../eval/common';
import { KB_DIR, RAW_DIR, arg, readJsonl, writeText } from './common';
import type { Screened } from './findings';

/**
 * BE-17: the second pass - another model checks every card against its paper and
 * keeps, fixes or drops it (paid, run on purpose).
 *
 *   GEMINI_FALLBACK_MODEL=gemini-3.8-flash pnpm --filter @dreamer/api kb:verify-findings [--tag=full] [--concurrency=8]
 *
 * Reads raw/findings.<tag>.jsonl, appends kept and fixed cards to
 * raw/findings.<tag>.verified.jsonl (resumable, like kb:extract-all) and writes the
 * counts with examples to kb/reports/verify-<tag>.md.
 */
const VerdictSchema = z.object({
  verdicts: z.array(
    z.object({
      n: z.number(),
      verdict: z.enum(['keep', 'fix', 'drop']),
      reason: z.string(),
      claim: z.string(),
      population: z.string(),
      app_use: z.string(),
    }),
  ),
});

interface Card {
  finding_id: string;
  openalex_id: string;
  claim: string;
  population: string;
  app_use: string;
  [key: string]: unknown;
}

async function main(): Promise<void> {
  const tag = arg('tag') ?? 'full';
  const version = arg('prompt') ?? 'v2';
  const cards = readJsonl<Card>(resolve(RAW_DIR, `findings.${tag}.jsonl`));
  const papers = new Map(
    readJsonl<Screened>(resolve(RAW_DIR, 'papers.screened.jsonl')).map((p) => [p.openalex_id, p]),
  );
  const out = resolve(RAW_DIR, `findings.${tag}.verified.jsonl`);
  const log = resolve(RAW_DIR, `findings.${tag}.verify-log.jsonl`);
  const doneFile = resolve(RAW_DIR, `findings.${tag}.verified.done`);
  const done = new Set(
    existsSync(doneFile) ? readFileSync(doneFile, 'utf8').split('\n').filter(Boolean) : [],
  );
  const byPaper = new Map<string, Card[]>();
  for (const card of cards)
    byPaper.set(card.openalex_id, [...(byPaper.get(card.openalex_id) ?? []), card]);
  const todo = [...byPaper.entries()].filter(([id]) => !done.has(id));
  console.log(`${todo.length} papers to check (${done.size} done)`);

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');

  let failed = 0;
  let finished = 0;
  const queue = [...todo];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [paperId, group] = item;
      const paper = papers.get(paperId);
      try {
        if (!paper?.abstract) throw new Error('no abstract');
        const { verdicts } = (
          await llm.structured(
            prompts.render(
              'kb-findings-verify',
              {
                title: paper.title,
                text: paper.abstract,
                cards: group
                  .map(
                    (c, i) =>
                      `${i + 1}. claim: ${c.claim}\n   population: ${c.population}\n   app_use: ${c.app_use}`,
                  )
                  .join('\n'),
              },
              version,
            ),
            VerdictSchema,
            'kb_findings_verify',
            { kind: 'library' },
          )
        ).value;
        const kept: Card[] = [];
        group.forEach((card, i) => {
          // A card the checker did not mention is dropped: unchecked is not verified.
          const v = verdicts.find((x) => x.n === i + 1) ?? {
            verdict: 'drop' as const,
            reason: 'not checked',
          };
          appendFileSync(
            log,
            JSON.stringify({
              finding_id: card.finding_id,
              verdict: v.verdict,
              reason: v.reason,
              before: card.claim,
              after: 'claim' in v ? v.claim : null,
            }) + '\n',
          );
          if (v.verdict === 'keep') kept.push({ ...card, verified: 'keep' });
          if (v.verdict === 'fix' && 'claim' in v)
            kept.push({
              ...card,
              claim: v.claim,
              population: v.population,
              app_use: v.app_use,
              verified: 'fix',
            });
        });
        if (kept.length) appendFileSync(out, kept.map((c) => JSON.stringify(c)).join('\n') + '\n');
        appendFileSync(doneFile, `${paperId}\n`);
      } catch {
        failed++;
      }
      if (++finished % 100 === 0) console.log(`${finished}/${todo.length}, ${failed} failed`);
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 8) }, worker));

  const entries = readJsonl<{
    verdict: string;
    reason: string;
    before: string;
    after: string | null;
  }>(log);
  const count = (v: string) => entries.filter((e) => e.verdict === v).length;
  const examples = (v: string, n: number) =>
    entries
      .filter((e) => e.verdict === v)
      .slice(0, n)
      .map(
        (e) =>
          `- ${e.reason}\n  - before: ${e.before}${v === 'fix' ? `\n  - after: ${e.after}` : ''}`,
      )
      .join('\n');
  writeText(
    resolve(KB_DIR, 'reports', `verify-${tag}.md`),
    `# Second pass over the cards (${tag})\n\nPrompt \`kb-findings-verify/${version}\`, model \`${process.env.GEMINI_FALLBACK_MODEL ?? '?'}\`.\n\n| keep | fix | drop | papers failed this run |\n| --- | --- | --- | --- |\n| ${count('keep')} | ${count('fix')} | ${count('drop')} | ${failed} |\n\n## Fixed (first 15)\n\n${examples('fix', 15)}\n\n## Dropped (first 15)\n\n${examples('drop', 15)}\n`,
  );
  console.log(
    `keep ${count('keep')}, fix ${count('fix')}, drop ${count('drop')}; ${failed} papers failed (run again to retry)`,
  );
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
