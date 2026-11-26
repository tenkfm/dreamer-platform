import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BudgetExhausted,
  CONTACT,
  RAW_DIR,
  arg,
  getWithRetry,
  today,
  writeJsonl,
  writeText,
} from './common';

/**
 * BE-17 step 0: candidate papers from OpenAlex - metadata and abstracts only.
 *
 *   pnpm --filter @dreamer/api kb:fetch-papers [--pages=2]
 *
 * No open-access filter and no year floor: a paywalled review is told in our own
 * words from its abstract (tier B), so it is as usable as an open one. Each page
 * is cached in raw/openalex/, so a run stopped by the free daily budget (a search
 * costs $0.001; the shared keyless budget is $0.10/day, $1/day with a free
 * OPENALEX_API_KEY) continues where it stopped.
 */
export const QUERIES = [
  'dream content analysis',
  'continuity hypothesis dreams',
  'threat simulation theory dreams',
  'nightmare frequency',
  'nightmare treatment imagery rehearsal',
  'dream recall frequency',
  'determinants of dream recall',
  'lucid dreaming induction',
  'targeted memory reactivation dreams',
  'emotion in dreams',
  'REM sleep emotional processing dreams',
  'dreams of the deceased grief',
  'pregnancy dreams',
  'recurring dreams',
  'typical dreams falling chased teeth',
  'typical dreams questionnaire',
  'dreams and mental health',
  'dream sharing wellbeing',
  'Hall Van de Castle norms',
  'dreams and stress',
  'sexual content in dreams',
  'flying dreams',
  'dreams of death and dying',
  'children dreams development',
  'gender differences dream content',
  'cross-cultural dream content',
  'dream incorporation of waking experience',
  'dream emotion regulation',
  // Health and the day after (BE-17 dialogue mode, 2026-11-26).
  'dreams next-day mood',
  'nightmares daytime functioning',
  'sleep paralysis',
  'medication induced vivid dreams nightmares',
  'antidepressants dreams',
  'dreams physical illness',
  'alcohol withdrawal dreams',
  'cannabis withdrawal dreams',
  'menstrual cycle dreams',
  'dreams creativity problem solving',
  'dreams romantic relationships partner',
  'REM sleep behavior disorder dream enactment',
  'insomnia dreams sleep quality',
];

const SELECT = [
  'id',
  'doi',
  'ids',
  'title',
  'publication_year',
  'type',
  'language',
  'cited_by_count',
  'is_retracted',
  'open_access',
  'best_oa_location',
  'primary_location',
  'authorships',
  'abstract_inverted_index',
].join(',');

interface OpenAlexWork {
  id: string;
  doi: string | null;
  ids?: { pmid?: string; pmcid?: string };
  title: string | null;
  publication_year: number | null;
  type: string | null;
  language: string | null;
  cited_by_count: number;
  is_retracted: boolean;
  open_access?: { is_oa: boolean; oa_status: string; oa_url: string | null };
  best_oa_location?: { license: string | null; landing_page_url: string | null } | null;
  primary_location?: {
    landing_page_url: string | null;
    source?: { display_name: string | null; type?: string | null } | null;
  } | null;
  authorships?: Array<{ author: { display_name: string } }>;
  abstract_inverted_index?: Record<string, number[]> | null;
}

export function abstractOf(index: Record<string, number[]> | null | undefined): string | null {
  if (!index) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index))
    for (const position of positions) words[position] = word;
  const text = words.filter(Boolean).join(' ').trim();
  return text || null;
}

const slug = (query: string) => query.toLowerCase().replace(/[^a-z0-9]+/g, '-');

async function page(
  query: string,
  kind: 'all' | 'reviews',
  n: number,
  cacheOnly: boolean,
): Promise<OpenAlexWork[] | null> {
  const cache = resolve(RAW_DIR, 'openalex', `${slug(query)}.${kind}.${n}.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8')) as OpenAlexWork[];
  if (cacheOnly) return null;
  const params = new URLSearchParams({
    search: query,
    'per-page': '100',
    page: String(n),
    select: SELECT,
    mailto: CONTACT,
  });
  if (kind === 'reviews') params.set('filter', 'type:review');
  // A free key raises the daily budget from the shared $0.10 to $1 (OPENALEX_API_KEY in .env).
  if (process.env.OPENALEX_API_KEY) params.set('api_key', process.env.OPENALEX_API_KEY);
  const res = await getWithRetry(`https://api.openalex.org/works?${params}`);
  const body = (await res.json()) as { results: OpenAlexWork[] };
  writeText(cache, JSON.stringify(body.results));
  return body.results;
}

async function main(): Promise<void> {
  const pages = Number(arg('pages') ?? 2);
  const works = new Map<string, { work: OpenAlexWork; queries: Set<string> }>();
  // Once the budget is spent the run goes on from the cache only, so the output
  // still holds every page fetched so far - never fewer works than the last run.
  let stopped = false;
  for (const query of QUERIES) {
    const plan: Array<['all' | 'reviews', number]> = [
      ...Array.from({ length: pages }, (_, i) => ['all', i + 1] as ['all', number]),
      ['reviews', 1],
    ];
    for (const [kind, n] of plan) {
      let results: OpenAlexWork[] | null;
      try {
        results = await page(query, kind, n, stopped);
      } catch (error) {
        if (!(error instanceof BudgetExhausted)) throw error;
        console.warn(
          '\nOpenAlex budget spent for today - the rest comes from the cache; run again tomorrow.',
        );
        stopped = true;
        results = null;
      }
      if (!results) continue;
      for (const work of results) {
        const entry = works.get(work.id) ?? { work, queries: new Set<string>() };
        entry.queries.add(query);
        works.set(work.id, entry);
      }
      process.stdout.write('.');
      if (results.length < 100) break;
    }
  }
  process.stdout.write('\n');

  const rows = [...works.values()].map(({ work, queries }) => ({
    openalex_id: work.id.replace('https://openalex.org/', ''),
    doi: work.doi?.replace('https://doi.org/', '') ?? null,
    pmid: work.ids?.pmid?.replace('https://pubmed.ncbi.nlm.nih.gov/', '') ?? null,
    pmcid: work.ids?.pmcid?.replace(/^.*\/(PMC\d+).*$/, '$1') ?? null,
    title: work.title,
    year: work.publication_year,
    type: work.type,
    language: work.language,
    journal: work.primary_location?.source?.display_name ?? null,
    source_type: work.primary_location?.source?.type ?? null,
    authors: (work.authorships ?? []).map((a) => a.author.display_name),
    cited_by: work.cited_by_count,
    retracted: work.is_retracted,
    is_oa: work.open_access?.is_oa ?? false,
    oa_status: work.open_access?.oa_status ?? null,
    oa_url: work.open_access?.oa_url ?? null,
    license: work.best_oa_location?.license ?? null,
    url: work.doi ?? work.primary_location?.landing_page_url ?? null,
    abstract: abstractOf(work.abstract_inverted_index),
    queries: [...queries],
    retrieved_at: today(),
  }));
  writeJsonl(resolve(RAW_DIR, 'papers.openalex.jsonl'), rows);
  console.log(`${rows.length} unique works${stopped ? ' (partial)' : ''}`);
}

if (require.main === module)
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
