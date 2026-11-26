import { dot } from '../ai/embeddings/embedding.types';

/** A finding as the search holds it in memory: the card, its source and its vector. */
export interface IndexedFinding {
  id: string;
  claim: string;
  population: string;
  method: string;
  domain: string;
  topics: string[];
  conditions: string[];
  symbols: string[];
  appUse: string;
  strength: string;
  vector: number[];
  source: {
    title: string;
    year: number | null;
    journal: string | null;
    url: string | null;
    doi: string | null;
    citedBy?: number | null;
  };
}

/** What the dream and the person's answers tell the search. */
export interface SearchFacts {
  topics: string[];
  symbols: string[];
  /** Conditions known about the person: true = applies, false = does not. */
  known: Record<string, boolean>;
}

/** The text a card is embedded from - the claim first, then what it is about and for whom. */
export const findingText = (f: {
  claim: string;
  topics: string[];
  conditions: string[];
  appUse: string;
}): string =>
  `${f.claim} Topics: ${f.topics.join(', ')}. Applies to: ${f.conditions.join(', ') || 'anyone'}. ${f.appUse}`;

const STRENGTH_BONUS: Record<string, number> = { high: 0.03, medium: 0.015, low: 0 };

/**
 * Top k findings for a query vector. Similarity, nudged by shared topics and
 * library symbols and by the study's strength (weights from the BE-17 prototype,
 * kb/reports/dialogue-prototype-v1.md). A card for a group the person is known
 * not to be in is pushed down, not removed: "no" may be a skipped question read
 * too strictly.
 */
export function searchFindings(
  findings: readonly IndexedFinding[],
  query: readonly number[],
  facts: SearchFacts,
  k: number,
): IndexedFinding[] {
  return findings
    .map((f) => {
      const topicHits = f.topics.filter((t) => facts.topics.includes(t)).length;
      const symbolHits = f.symbols.filter((s) => facts.symbols.includes(s)).length;
      const mismatch = f.conditions.some((c) => facts.known[c] === false);
      const score =
        dot(query, f.vector) +
        0.02 * Math.min(topicHits, 3) +
        0.04 * symbolHits +
        (STRENGTH_BONUS[f.strength] ?? 0) +
        // A recognised paper a little ahead of an uncited one: 0 at 0, ~0.02 at 100, at most 0.03.
        Math.min(0.03, 0.01 * Math.log10(1 + (f.source.citedBy ?? 0))) -
        (mismatch ? 0.1 : 0);
      return { f, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ f }) => f);
}
