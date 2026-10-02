import { addDays, dateKeyIn, hourIn } from './calendar';
import { HOME_TIPS } from './home-card-tips';
import { canonicalSymbol, morningInsight, type InsightDream } from './insight-rules';
import type { HomeCardKind, HomeCardTarget } from './insights';

/*
  Which cards Home shows (GET /v1/insights/cards): never an empty spot, from
  the first day on. Two slots:

  1. something about the user's own dreams, the first that applies:
     the week's pattern -> the question of a recent dream -> a symbol of the
     last dream, read in the Library;
  2. in the morning, until today's dream is told: "tell it before it fades";
     otherwise the card of the day - the symbol of the day and a tip, in turn.

  With nothing personal yet, the cards of the day fill both slots. Rules only,
  no model calls: the answer is instant and free.
*/

/** "Tell this morning's dream" shows from this hour until RECORD_UNTIL (local time). */
const RECORD_FROM = 4;
const RECORD_UNTIL = 12;
/** A dream's question is worth asking back for this many days. */
const RECAP_DAYS = 3;
/** The last dream's symbol stays relevant this long. */
const SYMBOL_DAYS = 30;

export interface HomeCardDream {
  id: string;
  title: string | null;
  createdAt: Date;
  /** The interpretation's "For you"; its closing question is the recap. */
  forYou: string | null;
  /** Symbol keywords, in the interpretation's order. */
  symbols: readonly string[];
  hasImage: boolean;
}

export interface HomeCardSymbol {
  slug: string;
  title: string;
  synonyms: readonly string[];
  description: string;
  hasImage: boolean;
}

export interface HomeCardInputs {
  now: Date;
  timeZone: string;
  /** Every dream of the current week, whatever its state. */
  week: readonly InsightDream[];
  /** The newest interpreted dream told before today, crisis dreams left out. */
  lastDream: HomeCardDream | null;
  /** Published Library symbols. */
  library: readonly HomeCardSymbol[];
}

/** A card before URLs: the API turns `image` and `action.path` into links. */
export interface HomeCardPlan {
  id: string;
  kind: HomeCardKind;
  overline: string;
  title: string | null;
  text: string;
  image: { library: string } | { dream: string } | null;
  action: {
    label: string;
    target: HomeCardTarget;
    dreamId: string | null;
    slug: string | null;
    /** target "article": the page on the site. */
    path: string | null;
  } | null;
}

const action = (
  label: string,
  target: HomeCardTarget,
  ref: { dreamId?: string; slug?: string; path?: string } = {},
): HomeCardPlan['action'] => ({
  label,
  target,
  dreamId: ref.dreamId ?? null,
  slug: ref.slug ?? null,
  path: ref.path ?? null,
});

/** The last question of a "For you" text, which always ends with one. */
export function closingQuestion(text: string): string | null {
  const sentences = text.trim().split(/(?<=[.!?]["”’]?)\s+/);
  for (let i = sentences.length - 1; i >= 0; i--) {
    const sentence = sentences[i]!.trim();
    if (/\?["”’]?$/.test(sentence)) return sentence;
  }
  return null;
}

/** The Library entry for a dream's symbol keyword: "snake" finds Snakes, "staircase" Stairs. */
export function librarySymbolFor<T extends HomeCardSymbol>(
  keyword: string,
  library: readonly T[],
): T | null {
  const word = canonicalSymbol(keyword);
  const forms = new Set([word, word.endsWith('s') ? word.slice(0, -1) : `${word}s`]);
  return (
    library.find((s) =>
      [s.slug.replace(/-/g, ' '), s.title, ...s.synonyms]
        .map((name) => canonicalSymbol(name))
        .some((name) => forms.has(name)),
    ) ?? null
  );
}

/** Days since 1970 of a "YYYY-MM-DD" key: turns the card of the day. */
const dayNumber = (dateKey: string) => Math.round(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);

function libraryImage(symbol: HomeCardSymbol | null): HomeCardPlan['image'] {
  return symbol?.hasImage ? { library: symbol.slug } : null;
}

function personalCard(input: HomeCardInputs, today: string): HomeCardPlan | null {
  const pattern = morningInsight(input.week, input.now, input.timeZone);
  if (pattern)
    return {
      id: `pattern-${pattern.symbol}`,
      kind: 'pattern',
      overline: 'Your morning insight',
      title: null,
      text: pattern.text,
      image: libraryImage(librarySymbolFor(pattern.symbol, input.library)),
      action: action('See the pattern', 'journal'),
    };

  const dream = input.lastDream;
  if (!dream) return null;
  const told = dateKeyIn(dream.createdAt, input.timeZone);

  const question = dream.forYou ? closingQuestion(dream.forYou) : null;
  if (question && told >= addDays(today, -RECAP_DAYS))
    return {
      id: `recap-${dream.id}`,
      kind: 'dream_recap',
      overline: told === addDays(today, -1) ? 'Yesterday’s dream' : 'Your last dream',
      title: dream.title,
      text: question,
      image: dream.hasImage ? { dream: dream.id } : null,
      action: action('Add a thought', 'dream', { dreamId: dream.id }),
    };

  if (told < addDays(today, -SYMBOL_DAYS)) return null;
  for (const keyword of dream.symbols) {
    const symbol = librarySymbolFor(keyword, input.library);
    if (symbol)
      return {
        id: `dream-symbol-${symbol.slug}`,
        kind: 'dream_symbol',
        overline: 'From your last dream',
        title: symbol.title,
        text: symbol.description,
        image: libraryImage(symbol),
        action: action('Explore the symbol', 'library_symbol', { slug: symbol.slug }),
      };
  }
  return null;
}

function recordCard(input: HomeCardInputs, today: string): HomeCardPlan | null {
  const hour = hourIn(input.now, input.timeZone);
  if (hour < RECORD_FROM || hour >= RECORD_UNTIL) return null;
  if (input.week.some((d) => dateKeyIn(d.createdAt, input.timeZone) === today)) return null;
  return {
    id: `record-${today}`,
    kind: 'record_prompt',
    overline: 'This morning',
    title: null,
    text: 'Tell this morning’s dream before it fades. One image or a feeling is enough.',
    image: null,
    action: action('Tell a dream', 'record'),
  };
}

/** The cards of the day, in today's order: the symbol of the day and a tip take turns first. */
function dailyCards(input: HomeCardInputs, today: string, taken: Set<string>): HomeCardPlan[] {
  const day = dayNumber(today);
  const library = [...input.library]
    .filter((s) => !taken.has(s.slug))
    .sort((a, b) => a.slug.localeCompare(b.slug));
  const symbol = library[day % Math.max(library.length, 1)];
  const tips = [HOME_TIPS[day % HOME_TIPS.length]!, HOME_TIPS[(day + 1) % HOME_TIPS.length]!];

  const symbolCard: HomeCardPlan | null = symbol
    ? {
        id: `symbol-${symbol.slug}`,
        kind: 'symbol_of_day',
        overline: 'Symbol of the day',
        title: symbol.title,
        text: symbol.description,
        image: libraryImage(symbol),
        action: action('Explore the symbol', 'library_symbol', { slug: symbol.slug }),
      }
    : null;
  const [tipCard, nextTipCard] = tips.map((tip): HomeCardPlan => ({
    id: `tip-${tip.id}`,
    kind: 'tip',
    overline: 'Dream tip',
    title: tip.title,
    text: tip.text,
    image: null,
    action: action('Read more', 'article', { path: tip.path }),
  }));
  const ordered = day % 2 === 0 ? [symbolCard, tipCard] : [tipCard, symbolCard];
  return [...ordered, nextTipCard].filter((c): c is HomeCardPlan => c !== null && c !== undefined);
}

/** One or two cards, in the order to show them. */
export function homeCards(input: HomeCardInputs): HomeCardPlan[] {
  const today = dateKeyIn(input.now, input.timeZone);
  const personal = personalCard(input, today);
  const cards: HomeCardPlan[] = personal ? [personal] : [];
  const record = recordCard(input, today);
  if (record) cards.push(record);
  if (cards.length < 2) {
    const taken = new Set(cards.flatMap((c) => (c.action?.slug ? [c.action.slug] : [])));
    cards.push(...dailyCards(input, today, taken).slice(0, 2 - cards.length));
  }
  return cards;
}
