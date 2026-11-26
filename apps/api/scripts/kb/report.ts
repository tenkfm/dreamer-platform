import { resolve } from 'node:path';
import { LIBRARY_CONTENT } from '@dreamer/shared';
import { KB_DIR, RAW_DIR, readJsonl, today, writeJsonl, writeText } from './common';
import type { MillerEntry } from './parse-miller';
import {
  TOPICS,
  relevance,
  sampleSizeOf,
  strengthOf,
  studyTypeOf,
  symbolMatchers,
  symbolsOf,
  tierOf,
  topicsOf,
  type Reject,
} from './screen';

/**
 * BE-17 step 0: screens the fetched papers and writes the go / no-go report.
 *
 *   pnpm --filter @dreamer/api kb:report
 *
 * Writes raw/papers.screened.jsonl (the shortlist with tier, type, strength,
 * topics, symbols) and kb/reports/collection.md (counts and samples to judge).
 */
interface RawPaper {
  openalex_id: string;
  doi: string | null;
  title: string | null;
  year: number | null;
  type: string | null;
  language: string | null;
  journal: string | null;
  authors: string[];
  cited_by: number;
  retracted: boolean;
  is_oa: boolean;
  license: string | null;
  url: string | null;
  abstract: string | null;
  queries: string[];
}

/** Entries that speak of people by race, religion or nation: dropped whole, never softened. */
const OFFENSIVE =
  /\b(negro(es)?|darkies?|jews?|jewess|jewish|gyps(y|ies)|chinam[ae]n|mulatto|savages?|indians?|turks?|heathens?)\b/i;

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '-');
const count = <T>(items: T[], key: (item: T) => string) => {
  const map = new Map<string, number>();
  for (const item of items) map.set(key(item), (map.get(key(item)) ?? 0) + 1);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
};
const table = (head: string[], rows: Array<Array<string | number>>) =>
  [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');

function main(): void {
  const papers = readJsonl<RawPaper>(resolve(RAW_DIR, 'papers.openalex.jsonl'));
  const miller = readJsonl<MillerEntry>(resolve(RAW_DIR, 'miller_entries.jsonl'));
  const books = readJsonl<{ source_id: string; title: string }>(
    resolve(RAW_DIR, 'sources.books.jsonl'),
  );
  const matchers = symbolMatchers(LIBRARY_CONTENT);

  const rejects: Reject[] = [];
  const kept = papers.flatMap((p) => {
    const verdict = relevance(p);
    if (!verdict.ok) {
      rejects.push(verdict.reason);
      return [];
    }
    const studyType = studyTypeOf(p);
    const sampleSize = sampleSizeOf(p.abstract);
    return [
      {
        ...p,
        tier: tierOf(p.license),
        study_type: studyType,
        sample_size: sampleSize,
        strength: strengthOf(studyType, sampleSize),
        topics: topicsOf(p),
        symbols: symbolsOf(`${p.title ?? ''} ${p.abstract ?? ''}`, matchers),
      },
    ];
  });
  writeJsonl(resolve(RAW_DIR, 'papers.screened.jsonl'), kept);

  const usable = kept.filter((p) => p.abstract);
  const tierA = kept.filter((p) => p.tier === 'A');
  const symbolHits = new Map<string, number>();
  for (const p of usable)
    for (const s of p.symbols) symbolHits.set(s, (symbolHits.get(s) ?? 0) + 1);
  const millerSymbols = new Set(miller.map((e) => e.symbol));
  const millerMatchers = symbolMatchers(LIBRARY_CONTENT);
  const libraryInMiller = LIBRARY_CONTENT.filter((s) =>
    [...millerSymbols].some((m) => millerMatchers.find((x) => x.slug === s.slug)!.re.test(m)),
  );
  const offensive = miller.filter((e) => OFFENSIVE.test(e.text) || OFFENSIVE.test(e.heading));
  const decade = (y: number | null) => (y ? `${Math.floor(y / 10) * 10}s` : 'unknown');
  const topCited = [...usable].sort((a, b) => b.cited_by - a.cited_by).slice(0, 25);
  const reviews = usable.filter((p) => p.study_type !== 'study');
  // A fixed sample so two runs of the report show the same papers.
  const sample = usable
    .filter((_, i) => i % Math.max(1, Math.floor(usable.length / 20)) === 0)
    .slice(0, 20);

  const md = `# Knowledge base - collection report (step 0)

Generated ${today()} by \`pnpm --filter @dreamer/api kb:report\`. Source data in \`apps/api/kb/raw/\` (not in git).

## Papers (OpenAlex)

| | count |
| --- | --- |
| fetched (unique) | ${papers.length} |
| about dreams (kept) | ${kept.length} |
| kept with an abstract (usable for a card) | ${usable.length} |
| tier A - open licence, text may be kept and quoted | ${tierA.length} (${pct(tierA.length, kept.length)}) |
| tier B - our own words from the abstract | ${kept.length - tierA.length} |
| reviews, systematic reviews, meta-analyses (usable) | ${reviews.length} |

Rejected: ${
    count(rejects, (r) => r)
      .map(([r, n]) => `${r} ${n}`)
      .join(', ') || 'none'
  }.

### Usable papers by type and strength

${table(
  ['study type', 'count'],
  count(usable, (p) => p.study_type),
)}

${table(
  ['strength (from metadata)', 'count'],
  count(usable, (p) => p.strength),
)}

### By licence (kept)

${table(
  ['licence', 'count'],
  count(kept, (p) => p.license ?? 'none stated'),
)}

### By decade (usable)

${table(
  ['decade', 'count'],
  count(usable, (p) => decade(p.year)).sort((a, b) => a[0].localeCompare(b[0])),
)}

### By language (usable)

${table(
  ['language', 'count'],
  count(usable, (p) => p.language ?? 'unknown'),
)}

### By topic (usable; a paper can have several)

${table(
  ['topic', 'papers'],
  TOPICS.map((t) => [t, usable.filter((p) => p.topics.includes(t)).length]).sort(
    (a, b) => Number(b[1]) - Number(a[1]),
  ),
)}

### Library symbols mentioned in usable papers

${symbolHits.size} of ${LIBRARY_CONTENT.length} library symbols appear in at least one title or abstract.

${table(
  ['symbol', 'papers'],
  [...symbolHits.entries()].sort((a, b) => b[1] - a[1]),
)}

Without a single paper: ${
    LIBRARY_CONTENT.filter((s) => !symbolHits.has(s.slug))
      .map((s) => s.slug)
      .join(', ') || 'none'
  }.

### Most cited usable papers

${table(
  ['year', 'title', 'journal', 'cited', 'tier', 'type'],
  topCited.map((p) => [
    p.year ?? '',
    (p.title ?? '').replace(/\|/g, '/').slice(0, 90),
    (p.journal ?? '').slice(0, 40),
    p.cited_by,
    p.tier,
    p.study_type,
  ]),
)}

### A fixed sample of usable papers - is each one really about dreams?

${table(
  ['year', 'title', 'topics'],
  sample.map((p) => [
    p.year ?? '',
    (p.title ?? '').replace(/\|/g, '/').slice(0, 100),
    p.topics.join(', '),
  ]),
)}

## Dream books (Project Gutenberg, public domain in the US and the EU)

${books.map((b) => `- \`${b.source_id}\` - ${b.title}`).join('\n')}

Miller (1901): ${miller.length} entries, ${millerSymbols.size} distinct symbols, median ${median(miller.map((e) => e.text.split(/\s+/).length))} words per entry.
Of our ${LIBRARY_CONTENT.length} library symbols, ${libraryInMiller.length} have a Miller entry.
Entries to drop whole for offensive wording (keyword screen, a person confirms): ${offensive.length} - ${offensive
    .slice(0, 30)
    .map((e) => e.heading)
    .join(', ')}${offensive.length > 30 ? ', ...' : ''}.

The other books are fetched but not parsed yet (Freud is prose, not a dictionary: it is used for the psychoanalytic view of frequent symbols in a later step).
`;
  const path = resolve(KB_DIR, 'reports', 'collection.md');
  writeText(path, md);
  console.log(`${kept.length} kept of ${papers.length}; report: ${path}`);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

main();
