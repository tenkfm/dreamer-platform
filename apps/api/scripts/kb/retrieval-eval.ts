import 'reflect-metadata';
import { resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import { z } from 'zod';
import { LlmService } from '../../src/ai/llm/llm.service';
import { fenceDreamText } from '../../src/ai/prompts/interpretation-context';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext, loadDreams } from '../eval/common';
import { RAW_DIR, arg, writeText } from './common';
import {
  FactsSchema,
  cardVectors,
  cardsBlock,
  embed,
  loadCards,
  search,
  type Card,
} from './retrieval';
import { CONDITIONS, TOPICS } from './screen';

/**
 * BE-17: which embedding model finds better cards for a dream.
 *
 *   pnpm --filter @dreamer/api kb:retrieval-eval --corpus=corpus [--models=gemini-embedding-2,gemini-embedding-001] [--k=10]
 *
 * For each test dream, the top k cards of each model are pooled, shuffled and rated
 * 0-2 by an LLM judge that does not know which model found them. Score per model:
 * the mean rating of its top k (2 = every card directly relevant).
 */
const RatingsSchema = z.object({
  ratings: z.array(z.object({ id: z.string(), score: z.number() })),
});

async function main(): Promise<void> {
  const corpus = arg('corpus') ?? 'corpus';
  const models = (arg('models') ?? 'gemini-embedding-2,gemini-embedding-001').split(',');
  const k = Number(arg('k') ?? 10);
  const cards = loadCards(corpus);
  const vectorsBy = new Map<string, Map<string, number[]>>();
  for (const model of models) vectorsBy.set(model, await cardVectors(corpus, model, cards));

  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock') throw new Error('No LLM keys in .env.');

  const { dreams } = loadDreams();
  const ids = (
    arg('dreams') ??
    'house-stairs,frozen-lake,late-exam,teeth,ex-partner,chased,very-short,non-english'
  ).split(',');
  const totals = new Map(models.map((m) => [m, { sum: 0, n: 0, direct: 0 }]));
  const rows: string[] = [];
  for (const id of ids) {
    const dream = dreams.find((d) => d.id === id);
    if (!dream) continue;
    const known = dream.details
      ? `Feelings: ${dream.details.emotions?.join(', ') || '-'}. Recurs: ${dream.details.recurrence ?? '-'}.`
      : 'nothing yet';
    const facts = (
      await llm.structured(
        prompts.render(
          'kb-dream-facts',
          {
            symbols: LIBRARY_CONTENT.map((s) => s.slug).join(', '),
            topics: TOPICS.join(', '),
            conditions: CONDITIONS.join(', '),
            known,
            dream: fenceDreamText(dream.text),
          },
          'v1',
        ),
        FactsSchema,
        'kb_dream_facts',
        { kind: 'eval' },
      )
    ).value;
    const tops = new Map<string, Card[]>();
    for (const model of models) {
      const [query] = await embed([facts.summary], model, 'RETRIEVAL_QUERY');
      tops.set(model, search(cards, vectorsBy.get(model)!, query!, facts, k));
    }
    const pool = [
      ...new Map([...tops.values()].flat().map((c) => [c.finding_id, c])).values(),
    ].sort((a, b) => a.finding_id.localeCompare(b.finding_id));
    const { ratings } = (
      await llm.structured(
        prompts.render(
          'kb-judge-relevance',
          { known, dream: fenceDreamText(dream.text), cards: cardsBlock(pool) },
          'v1',
        ),
        RatingsSchema,
        'kb_judge_relevance',
        { kind: 'eval' },
      )
    ).value;
    const score = new Map(
      ratings.map((r) => [r.id, Math.max(0, Math.min(2, Math.round(r.score)))]),
    );
    const cells = models.map((model) => {
      const top = tops.get(model)!;
      const s = top.reduce((sum, c) => sum + (score.get(c.finding_id) ?? 0), 0);
      const direct = top.filter((c) => score.get(c.finding_id) === 2).length;
      const t = totals.get(model)!;
      t.sum += s;
      t.n += top.length;
      t.direct += direct;
      return `${(s / top.length).toFixed(2)} (${direct} direct)`;
    });
    rows.push(`| ${id} | ${cells.join(' | ')} |`);
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  const md = `# Retrieval eval - ${corpus}, top ${k}

Mean judge rating of each model's top ${k} (0-2; 2 = directly relevant), and how many of the ${k} are directly relevant.

| dream | ${models.join(' | ')} |
| --- | ${models.map(() => '---').join(' | ')} |
${rows.join('\n')}
| **all** | ${models
    .map((m) => {
      const t = totals.get(m)!;
      return `**${(t.sum / t.n).toFixed(2)}** (${t.direct} direct)`;
    })
    .join(' | ')} |
`;
  const file = resolve(RAW_DIR, 'qa', `retrieval-eval.${corpus}.md`);
  writeText(file, md);
  console.log(md);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
