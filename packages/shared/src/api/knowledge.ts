import { z } from 'zod';

/*
  The research knowledge base (BE-17, docs/knowledge-base.md): finding cards
  written in our own words from papers, each with its source. These rules are
  shared by the collection scripts and the API, so both keep and refuse the same
  things.
*/

export const KB_TOPICS = [
  'nightmares',
  'recall',
  'lucid',
  'continuity',
  'threat_simulation',
  'emotion',
  'grief',
  'pregnancy',
  'recurring',
  'typical_dreams',
  'sex',
  'stress',
  'mental_health',
  'memory',
  'tmr',
  'irt',
  'children',
  'gender',
  'culture',
  'sleep_quality',
  'sleep_paralysis',
  'medication',
  'physical_health',
  'next_day',
  'creativity',
  'relationships',
] as const;
export type KbTopic = (typeof KB_TOPICS)[number];

/** When a finding applies to a person - what the dialogue asks about when it does not know. */
export const KB_CONDITIONS = [
  'recurring_dream',
  'nightmare_distress',
  'stress',
  'trauma',
  'grief',
  'pregnancy',
  'postpartum',
  'child',
  'teen',
  'older_adult',
  'female',
  'male',
  'sleep_problems',
  'medication',
  'substance_use',
  'mental_health_condition',
  'physical_illness',
  'menstrual_cycle',
  'relationship_change',
  'life_transition',
  'negative_waking_mood',
  'lucid_interest',
] as const;
export type KbCondition = (typeof KB_CONDITIONS)[number];

/** The one area of a person's life a finding speaks to; a reading has a section per area. */
export const KB_DOMAINS = [
  'psyche',
  'health',
  'sleep',
  'day_impact',
  'relationships',
  'life_events',
  'development',
  'culture',
] as const;
export type KbDomain = (typeof KB_DOMAINS)[number];

export const KB_METHODS = [
  'survey',
  'lab',
  'diary',
  'experiment',
  'content_analysis',
  'meta_analysis',
  'review',
  'case_study',
  'other',
] as const;

export const KB_STRENGTHS = ['high', 'medium', 'low'] as const;

/** Licences under which we may keep a paper's text and quote it, with attribution (tier A). */
export const KB_OPEN_LICENCES = ['cc-by', 'cc-by-sa', 'cc0', 'public-domain'] as const;

/** A: text may be kept and quoted. B: metadata and our own words only. */
export function kbTierOf(license: string | null | undefined): 'A' | 'B' {
  return license && (KB_OPEN_LICENCES as readonly string[]).includes(license) ? 'A' : 'B';
}

/**
 * Preprint and deposit servers without peer review (Zenodo, OSF and PsyArXiv, SSRN,
 * Preprints.org, Research Square, arXiv, bioRxiv/medRxiv): left out until a reviewed
 * version is published, which OpenAlex lists as a separate work.
 */
export function kbNotPeerReviewed(
  doi: string | null | undefined,
  url: string | null | undefined,
): boolean {
  const id = `${doi ?? ''} ${url ?? ''}`.toLowerCase();
  return /10\.5281\/zenodo|10\.31234\/|10\.31219\/|10\.2139\/ssrn|10\.20944\/preprints|10\.21203\/rs\.|10\.48550\/arxiv|10\.1101\/20\d\d|zenodo\.org|osf\.io|psyarxiv|ssrn\.com|preprints\.org|researchsquare|arxiv\.org|biorxiv|medrxiv/.test(
    id,
  );
}

/** OpenAlex work types we take: reviewed articles, reviews and books. */
export const KB_WORK_TYPES = ['article', 'review', 'book-chapter', 'book'] as const;

/**
 * Peer-reviewed publications only: no theses, conference abstracts, preprints,
 * editorials or reports, and nothing whose main home is a repository (a thesis or a
 * report there, rarely a reviewed paper) - by OpenAlex's work and source types.
 */
export function kbPublicationAllowed(
  workType: string | null | undefined,
  sourceType: string | null | undefined,
): boolean {
  if (!workType || !(KB_WORK_TYPES as readonly string[]).includes(workType)) return false;
  return sourceType !== 'repository' && sourceType !== 'conference';
}

/** Keeps only values from a closed list - what a model writes outside it is dropped, not kept. */
export function kbOnly<T extends string>(
  list: readonly T[],
  values: readonly string[] | undefined,
): T[] {
  return (values ?? []).filter((v): v is T => (list as readonly string[]).includes(v));
}

/** One paper or book, as `apps/api/kb/sources.jsonl` holds it. Never its text. */
export const KbSourceSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['paper', 'dream_book', 'encyclopedia', 'norms']),
  title: z.string().min(1),
  authors: z.array(z.string()),
  year: z.number().int().nullable(),
  journal: z.string().nullable(),
  doi: z.string().nullable(),
  url: z.string().nullable(),
  license: z.string().nullable(),
  tier: z.enum(['A', 'B']),
  studyType: z.string().nullable(),
  sampleSize: z.number().int().nullable(),
  citedBy: z.number().int().nullable().default(null),
  retrievedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type KbSource = z.infer<typeof KbSourceSchema>;

/** One entry of the symbol dictionary, as `apps/api/kb/symbols.jsonl` holds it. */
export const KbSymbolSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  synonyms: z.array(z.string()),
  /** The library symbol this entry adds to, if any. */
  librarySlug: z.string().nullable(),
  /** Miller 1901, rewritten (public domain). */
  dreamBook: z
    .object({
      summary: z.string(),
      variants: z.array(z.object({ condition: z.string(), meaning: z.string() })),
    })
    .nullable(),
  /** Our words from encyclopedia facts; the articles attributed (CC BY-SA). */
  spiritual: z
    .object({
      text: z.string(),
      sources: z.array(z.object({ title: z.string(), url: z.string() })),
    })
    .nullable(),
  /** Text citing finding ids in square brackets, and those ids. */
  research: z.object({ text: z.string(), findingIds: z.array(z.string()).min(1) }).nullable(),
});
export type KbSymbol = z.infer<typeof KbSymbolSchema>;

/** Where the dream-book meanings come from - shown with the Dream book lens. */
export const KB_DREAM_BOOK_SOURCE = {
  title: 'Gustavus Hindman Miller, Ten Thousand Dreams Interpreted (1901), public domain',
  url: 'https://www.gutenberg.org/ebooks/926',
} as const;

/** One finding, as `apps/api/kb/findings.jsonl` holds it. */
export const KbFindingSchema = z.object({
  id: z.string().min(1),
  sourceId: z.string().min(1),
  claim: z.string().min(10),
  population: z.string(),
  method: z.enum(KB_METHODS),
  domain: z.enum(KB_DOMAINS),
  topics: z.array(z.enum(KB_TOPICS)),
  conditions: z.array(z.enum(KB_CONDITIONS)),
  /** Library slugs. */
  symbols: z.array(z.string()),
  appUse: z.string(),
  strength: z.enum(KB_STRENGTHS),
  /** keep / fix: what the second model said about the card. */
  check: z.enum(['keep', 'fix']),
});
export type KbFinding = z.infer<typeof KbFindingSchema>;
