/**
 * BE-17 step 0: rules that sort candidate papers - pure functions, tested in screen.spec.ts.
 * They are deliberately simple keyword rules: their job is a first count and a
 * shortlist for the LLM, not the final judgement.
 */

export const TOPICS = [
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
export type Topic = (typeof TOPICS)[number];

/** When a finding applies to a person - what the dialogue asks about when it does not know. */
export const CONDITIONS = [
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

export const DOMAINS = [
  'psyche',
  'health',
  'sleep',
  'day_impact',
  'relationships',
  'life_events',
  'development',
  'culture',
] as const;

const TOPIC_RULES: Record<Topic, RegExp> = {
  nightmares: /nightmare|bad dream|disturbing dream/,
  recall: /dream recall|recall of dreams|remember(ing)? (their |of )?dreams/,
  lucid: /lucid/,
  continuity: /continuity|waking (life|experience|concerns)|incorporat/,
  threat_simulation: /threat simulation|threat[- ]rehearsal|social simulation/,
  emotion: /emotion|affect(ive)?\b|mood|fear|anxiety|joy/,
  grief: /grief|bereave|deceased|mourning/,
  pregnancy: /pregnan|postpartum|perinatal/,
  recurring: /recurr(ent|ing) dream|repetitive dream/,
  typical_dreams:
    /typical dream|teeth|being chased|chase|falling|flying|naked|exam(ination)? dream/,
  sex: /sexual|erotic/,
  stress: /stress|trauma|ptsd|pandemic|covid|war\b/,
  mental_health: /depress|psychiatr|schizophren|mental health|wellbeing|well-being|psychopatholog/,
  memory: /memory|consolidat|learning/,
  tmr: /targeted memory reactivation|\btmr\b/,
  irt: /imagery rehearsal|\birt\b/,
  children: /child|adolescen|kids|school-age/,
  gender: /gender|sex differences|women and men|men and women/,
  culture: /cultur|cross-national|ethnic/,
  sleep_quality: /insomnia|sleep quality|sleep disturbance|poor sleep/,
  sleep_paralysis: /sleep paralysis/,
  medication: /medication|antidepress|beta-blocker|drug-induced|withdrawal|alcohol|cannabis|ssri/,
  physical_health: /illness|disease|cancer|pain|fever|migraine|parkinson|menstrua|menopaus|cardiac/,
  next_day: /next[- ]day|following day|daytime|morning mood|waking mood|day after/,
  creativity: /creativ|problem[- ]solving|insight/,
  relationships: /romantic|partner|relationship|attachment|jealous|infidelity/,
};

/** Phrases where "dream" is not a dream: they are removed before the relevance test. */
const NOT_DREAMS =
  /american dream|dream team|dream job|dream house|pipe dream|dreamweaver|dream act|dreamers act|dream of (a|an|the) (better|new|future)|dreamcatcher|dreamworks|dream machine|i have a dream|field of dreams|untamed dream|reality to dreams?|dreams? come true|dream (trial|study group|consortium|cohort)|dream of (becoming|having|owning)/g;
const DREAM = /\bdream(s|ing|ed|t|er|ers|work|like)?\b|nightmare|\blucid\b|oneiri|hypnagog/g;
const ANIMALS = /\b(rats?|mice|mouse|rodents?|zebrafish|macaques?|monkeys|cats|drosophila)\b/;

export type Reject =
  | 'retracted'
  | 'no_title'
  | 'not_about_dreams'
  | 'animal_study'
  | 'drug_trial'
  | 'not_peer_reviewed';

/**
 * Preprint and deposit servers without peer review (Zenodo, OSF and PsyArXiv, SSRN,
 * Preprints.org, Research Square, arXiv, bioRxiv/medRxiv): left out until a reviewed
 * version is published, which OpenAlex lists as a separate work.
 */
export function notPeerReviewed(doi: string | null, url: string | null): boolean {
  const id = `${doi ?? ''} ${url ?? ''}`.toLowerCase();
  return /10\.5281\/zenodo|10\.31234\/|10\.31219\/|10\.2139\/ssrn|10\.20944\/preprints|10\.21203\/rs\.|10\.48550\/arxiv|10\.1101\/20\d\d|zenodo\.org|osf\.io|psyarxiv|ssrn\.com|preprints\.org|researchsquare|arxiv\.org|biorxiv|medrxiv/.test(
    id,
  );
}

export interface PaperIn {
  doi?: string | null;
  url?: string | null;
  title: string | null;
  abstract: string | null;
  type: string | null;
  retracted: boolean;
  license: string | null;
}

export function relevance(paper: PaperIn): { ok: true } | { ok: false; reason: Reject } {
  if (paper.retracted) return { ok: false, reason: 'retracted' };
  if (!paper.title) return { ok: false, reason: 'no_title' };
  if (notPeerReviewed(paper.doi ?? null, paper.url ?? null))
    return { ok: false, reason: 'not_peer_reviewed' };
  // Upper-case DREAM is an acronym (a gene, a trial, a software package), never a dream.
  const strip = (s: string) =>
    s
      .replace(/\bDREAMS?\b/g, '')
      .toLowerCase()
      .replace(NOT_DREAMS, '');
  const title = strip(paper.title);
  const abstract = strip(paper.abstract ?? '');
  const inTitle = (title.match(DREAM) ?? []).length;
  const inAbstract = (abstract.match(DREAM) ?? []).length;
  // With an abstract, the abstract has to be about dreams too; a title alone is often a metaphor.
  const about = paper.abstract ? inAbstract >= 2 || (inTitle > 0 && inAbstract >= 1) : inTitle > 0;
  if (!about) return { ok: false, reason: 'not_about_dreams' };
  const text = `${title} ${abstract}`;
  if (ANIMALS.test(text) && !/\b(humans?|participants|patients)\b/.test(text))
    return { ok: false, reason: 'animal_study' };
  if (/placebo|double-blind/.test(text) && !/imagery rehearsal|psychotherap/.test(text))
    return { ok: false, reason: 'drug_trial' };
  return { ok: true };
}

/** A: we may keep and quote the text. B: metadata and our own words only. */
export function tierOf(license: string | null): 'A' | 'B' {
  return license && ['cc-by', 'cc-by-sa', 'cc0', 'public-domain'].includes(license) ? 'A' : 'B';
}

export type StudyType = 'meta_analysis' | 'systematic_review' | 'review' | 'study';

export function studyTypeOf(paper: Pick<PaperIn, 'title' | 'abstract' | 'type'>): StudyType {
  const text = `${paper.title ?? ''} ${paper.abstract ?? ''}`.toLowerCase();
  if (/meta-analy|meta analy/.test(text)) return 'meta_analysis';
  if (/systematic review|scoping review/.test(text)) return 'systematic_review';
  if (paper.type === 'review' || /\breview\b/.test((paper.title ?? '').toLowerCase()))
    return 'review';
  return 'study';
}

const NUMBER = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
const SAMPLE = [
  new RegExp(String.raw`\b[nN]\s*=\s*${NUMBER}`, 'g'),
  new RegExp(
    String.raw`\b${NUMBER}\s+(?:\w+\s){0,2}(?:participants|subjects|students|adults|children|respondents|patients|women|men|individuals|volunteers|people|persons)\b`,
    'g',
  ),
];

/**
 * The largest number of people the abstract states ("N = 120", "1,203 adults"), or null.
 * Dream reports are not people: "1612 diary dreams" from 425 participants is a sample of 425.
 */
export function sampleSizeOf(abstract: string | null): number | null {
  if (!abstract) return null;
  let best: number | null = null;
  for (const re of SAMPLE)
    for (const match of abstract.matchAll(re)) {
      const n = Number((match[1] ?? '').replace(/,/g, ''));
      // "in 2004 with Swedish subjects" is a year; a bare "2004 participants" is a sample.
      if (n >= 1900 && n <= 2030 && /^\d+\s+\w+\s/.test(match[0]) && !match[0].includes('='))
        continue;
      if (n > 0 && n < 10_000_000 && (best === null || n > best)) best = n;
    }
  return best;
}

/** Strength from what the paper is, not from a model's opinion. */
export function strengthOf(type: StudyType, n: number | null): 'high' | 'medium' | 'low' {
  if (type === 'meta_analysis' || type === 'systematic_review') return 'high';
  if (type === 'study' && n !== null && n >= 1000) return 'high';
  if (type === 'review' || (n !== null && n >= 100)) return 'medium';
  return 'low';
}

export function topicsOf(paper: Pick<PaperIn, 'title' | 'abstract'>): Topic[] {
  const text = `${paper.title ?? ''} ${paper.abstract ?? ''}`.toLowerCase();
  return TOPICS.filter((topic) => TOPIC_RULES[topic].test(text));
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matchers for library symbols: the title and every synonym, as whole words (plural allowed). */
export function symbolMatchers(
  symbols: ReadonlyArray<{ slug: string; title: string; synonyms: readonly string[] }>,
): Array<{ slug: string; re: RegExp }> {
  return symbols.map((s) => {
    const terms = [s.title, ...s.synonyms]
      .map((t) => escape(t.toLowerCase().trim()))
      .filter(Boolean);
    return { slug: s.slug, re: new RegExp(String.raw`\b(?:${terms.join('|')})(?:s|es)?\b`) };
  });
}

/**
 * Symbols named in a sentence that is about a dream: "key findings" is not a key,
 * "teeth in dreams" is teeth.
 */
export function symbolsOf(
  text: string,
  matchers: ReadonlyArray<{ slug: string; re: RegExp }>,
): string[] {
  const dreamy = text
    .toLowerCase()
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => new RegExp(DREAM.source).test(sentence));
  return matchers.filter((m) => dreamy.some((sentence) => m.re.test(sentence))).map((m) => m.slug);
}
