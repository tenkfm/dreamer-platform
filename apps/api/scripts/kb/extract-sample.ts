import 'reflect-metadata';
import { resolve } from 'node:path';
import { LlmService } from '../../src/ai/llm/llm.service';
import { PromptService } from '../../src/ai/prompts/prompt.service';
import { bootContext } from '../eval/common';
import { existsSync, readFileSync } from 'node:fs';
import { RAW_DIR, arg, readJsonl, writeJsonl, writeText } from './common';
import { only, outputSchema, slugs, type Screened } from './findings';
import { CONDITIONS, TOPICS } from './screen';

/**
 * BE-17 step 0: a trial extraction of finding cards from a sample of abstracts, to
 * judge their quality before the full (paid) run.
 *
 *   pnpm --filter @dreamer/api kb:extract-sample [--n=30] [--prompt=v2] [--tag=gemini-3.6-flash]
 *   pnpm --filter @dreamer/api kb:extract-sample --top=300 --tag=corpus   (a mini corpus, not frozen)
 *
 * The sample is frozen in raw/qa/sample-ids.json on the first run, so every prompt
 * and model is compared on the same papers.
 *
 * Writes raw/findings.sample.<tag>.jsonl and raw/qa/findings-sample.<tag>.md: each card next to
 * the abstract it came from, for a person to check (no invented numbers, nothing
 * copied, the claim not stronger than the paper). Both stay out of git.
 */
/** Strongest first, one paper per main topic in turn, so the sample is not thirty nightmare papers. */
function pick(papers: Screened[], n: number, within: readonly string[] = TOPICS): Screened[] {
  const rank = { high: 0, medium: 1, low: 2 } as Record<string, number>;
  const sorted = papers
    .filter((p) => p.abstract && p.abstract.split(/\s+/).length >= 80)
    .sort((a, b) => (rank[a.strength] ?? 2) - (rank[b.strength] ?? 2) || b.cited_by - a.cited_by);
  const chosen: Screened[] = [];
  const seen = new Set<string>();
  while (chosen.length < n) {
    let added = false;
    for (const topic of within) {
      const next = sorted.find(
        (p) =>
          !seen.has(p.openalex_id) &&
          (within === TOPICS ? p.topics[0] === topic : p.topics.includes(topic)),
      );
      if (next && chosen.length < n) {
        chosen.push(next);
        seen.add(next.openalex_id);
        added = true;
      }
    }
    if (!added) break;
  }
  return chosen;
}

async function main(): Promise<void> {
  const n = Number(arg('n') ?? 30);
  const version = arg('prompt') ?? 'v2';
  const tag = arg('tag') ?? version;
  const screened = readJsonl<Screened>(resolve(RAW_DIR, 'papers.screened.jsonl'));
  const top = arg('top') ? Number(arg('top')) : null;
  const idsFile = resolve(RAW_DIR, 'qa', 'sample-ids.json');
  let papers: Screened[];
  const topics = arg('topics')?.split(',');
  if (top)
    papers = pick(
      topics ? screened.filter((p) => p.topics.some((t) => topics.includes(t))) : screened,
      top,
      topics,
    );
  else if (existsSync(idsFile)) {
    const ids = JSON.parse(readFileSync(idsFile, 'utf8')) as string[];
    papers = ids.flatMap((id) => screened.filter((p) => p.openalex_id === id));
  } else {
    papers = pick(screened, n);
    writeText(idsFile, JSON.stringify(papers.map((p) => p.openalex_id)));
  }
  const app = await bootContext();
  const llm = app.get(LlmService);
  const prompts = app.get(PromptService);
  if (llm.primary.name === 'mock')
    throw new Error('No LLM keys in .env: the mock cannot extract findings.');

  const cards: Array<Record<string, unknown>> = [];
  const qa: string[] = ['# Trial finding cards - check each against its abstract\n'];
  let failed = 0;
  const queue = [...papers];
  const worker = async () => {
    for (let paper = queue.shift(); paper; paper = queue.shift()) await one(paper);
  };
  const one = async (paper: Screened) => {
    try {
      const { value } = await llm.structured(
        prompts.render(
          'kb-findings',
          {
            symbols: slugs.join(', '),
            topics: TOPICS.join(', '),
            conditions: CONDITIONS.join(', '),
            title: paper.title,
            year: String(paper.year ?? ''),
            journal: paper.journal ?? '',
            text: paper.abstract ?? '',
          },
          version,
        ),
        outputSchema(version),
        'kb_findings',
        { kind: 'library' },
      );
      const findings = value.findings.map((f) => ({
        ...f,
        // The closed list holds; anything else the model wrote is dropped, not kept.
        symbols: only(slugs, f.symbols),
        topics: only(TOPICS, f.topics),
        ...(f.conditions ? { conditions: only(CONDITIONS, f.conditions) } : {}),
        doi: paper.doi,
        title: paper.title,
        year: paper.year,
        tier: paper.tier,
        license: paper.license,
        strength: paper.strength,
        url: paper.url,
        openalex_id: paper.openalex_id,
      }));
      cards.push(...findings);
      qa.push(
        `## ${paper.title} (${paper.year ?? 'n.d.'})\n\n${paper.doi ? `https://doi.org/${paper.doi}` : (paper.url ?? '')} - tier ${paper.tier}, ${paper.study_type}, strength ${paper.strength}\n\n> ${paper.abstract}\n\n${findings.length ? findings.map((f, i) => `${i + 1}. **${f.claim}**\n   - population: ${f.population}; method: ${f.method}${f.domain ? `; domain: ${f.domain}; conditions: ${(f.conditions ?? []).join(', ') || '-'}` : ''}\n   - topics: ${f.topics.join(', ')}; symbols: ${f.symbols.join(', ') || '-'}\n   - app use: ${f.app_use}`).join('\n') : '_no findings_'}\n`,
      );
      process.stdout.write('.');
    } catch (error) {
      failed++;
      process.stdout.write('x');
      console.error(`\n${paper.openalex_id}: ${(error as Error).message}`);
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency') ?? 4) }, worker));
  process.stdout.write('\n');
  // Stable ids: the paper plus the finding's place in it, so corpora can be merged and re-run.
  const perPaper = new Map<unknown, number>();
  for (const card of cards) {
    const n = (perPaper.get(card.openalex_id) ?? 0) + 1;
    perPaper.set(card.openalex_id, n);
    card.finding_id = `${String(card.openalex_id)}-${n}`;
  }
  writeJsonl(
    resolve(RAW_DIR, top ? `findings.${tag}.jsonl` : `findings.sample.${tag}.jsonl`),
    cards,
  );
  writeText(resolve(RAW_DIR, 'qa', `findings-sample.${tag}.md`), qa.join('\n'));
  console.log(`${cards.length} cards from ${papers.length - failed} papers (${failed} failed)`);
  await app.close();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
