import { resolve } from 'node:path';
import {
  KB_CONDITIONS,
  KB_DOMAINS,
  KB_METHODS,
  KB_STRENGTHS,
  KB_TOPICS,
  KbFindingSchema,
  KbSourceSchema,
  kbNotPeerReviewed,
  kbOnly,
  kbTierOf,
  type KbFinding,
  type KbSource,
} from '@dreamer/shared';
import { KB_DIR, RAW_DIR, arg, readJsonl, writeJsonl } from './common';

/**
 * BE-17: the committed knowledge base from the checked cards.
 *
 *   pnpm --filter @dreamer/api kb:build [--tag=full]
 *
 * Reads raw/findings.<tag>.verified.jsonl and raw/papers.screened.jsonl, writes
 * kb/sources.jsonl and kb/findings.jsonl - metadata and our own words, never a
 * paper's text - each row checked against the shared schema. `db:seed-kb` loads them.
 */
interface RawCard {
  finding_id: string;
  openalex_id: string;
  claim: string;
  population: string;
  method: string;
  domain?: string;
  topics: string[];
  conditions?: string[];
  symbols: string[];
  app_use: string;
  strength: string;
  verified: 'keep' | 'fix';
  doi: string | null;
  url: string | null;
}

interface RawPaper {
  openalex_id: string;
  doi: string | null;
  title: string | null;
  year: number | null;
  journal: string | null;
  authors: string[];
  license: string | null;
  url: string | null;
  study_type: string;
  sample_size: number | null;
  cited_by: number;
  retrieved_at: string;
}

const pick = <T extends string>(list: readonly T[], value: string | undefined, fallback: T): T =>
  (list as readonly string[]).includes(value ?? '') ? (value as T) : fallback;

function main(): void {
  const tag = arg('tag') ?? 'full';
  const cards = readJsonl<RawCard>(resolve(RAW_DIR, `findings.${tag}.verified.jsonl`));
  const papers = new Map(
    readJsonl<RawPaper>(resolve(RAW_DIR, 'papers.screened.jsonl')).map((p) => [p.openalex_id, p]),
  );

  // The same study listed twice (a reprint, a journal and a newsletter version): the
  // most cited one stays, the other's cards go - a reading must not cite it twice.
  const titleKey = (t: string | null) =>
    (t ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const best = new Map<string, RawPaper>();
  for (const p of papers.values()) {
    const key = titleKey(p.title);
    const kept = best.get(key);
    if (!kept || p.cited_by > kept.cited_by) best.set(key, p);
  }
  const findings: KbFinding[] = [];
  const used = new Set<string>();
  let dropped = 0;
  for (const card of cards) {
    const paper = papers.get(card.openalex_id);
    if (
      !paper ||
      kbNotPeerReviewed(paper.doi, paper.url) ||
      best.get(titleKey(paper.title)) !== paper
    ) {
      dropped++;
      continue;
    }
    const finding = KbFindingSchema.safeParse({
      id: card.finding_id,
      sourceId: card.openalex_id,
      claim: card.claim.trim(),
      population: card.population.trim(),
      method: pick(KB_METHODS, card.method, 'other'),
      domain: pick(KB_DOMAINS, card.domain, 'psyche'),
      topics: kbOnly(KB_TOPICS, card.topics),
      conditions: kbOnly(KB_CONDITIONS, card.conditions),
      symbols: card.symbols,
      appUse: card.app_use.trim(),
      strength: pick(KB_STRENGTHS, card.strength, 'low'),
      check: card.verified,
    });
    if (!finding.success) {
      dropped++;
      continue;
    }
    findings.push(finding.data);
    used.add(card.openalex_id);
  }

  const sources: KbSource[] = [...used].map((id) => {
    const p = papers.get(id)!;
    return KbSourceSchema.parse({
      id,
      kind: 'paper',
      title: p.title ?? '',
      authors: p.authors,
      year: p.year,
      journal: p.journal,
      doi: p.doi,
      url: p.doi ? `https://doi.org/${p.doi}` : p.url,
      license: p.license,
      tier: kbTierOf(p.license),
      studyType: p.study_type,
      sampleSize: p.sample_size,
      citedBy: p.cited_by,
      retrievedAt: p.retrieved_at,
    });
  });

  // Stable order, so a rebuild shows only real changes in the diff.
  sources.sort((a, b) => a.id.localeCompare(b.id));
  findings.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  writeJsonl(resolve(KB_DIR, 'sources.jsonl'), sources);
  writeJsonl(resolve(KB_DIR, 'findings.jsonl'), findings);
  console.log(`${findings.length} findings from ${sources.length} sources (${dropped} left out)`);
}

main();
