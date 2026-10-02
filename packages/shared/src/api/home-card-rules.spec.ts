import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  closingQuestion,
  homeCards,
  librarySymbolFor,
  type HomeCardDream,
  type HomeCardInputs,
  type HomeCardSymbol,
} from './home-card-rules';
import { HOME_TIPS } from './home-card-tips';
import { HomeCardsSchema } from './insights';

const TZ = 'Europe/London'; // UTC+1 in September
const MORNING = new Date('2026-09-24T07:00:00Z'); // Thursday, 08:00 in London
const EVENING = new Date('2026-09-24T18:00:00Z');

const symbol = (slug: string, title: string, synonyms: string[] = []): HomeCardSymbol => ({
  slug,
  title,
  synonyms,
  description: `${title} in a dream.`,
  hasImage: true,
});
const LIBRARY = [
  symbol('stairs', 'Stairs', ['staircase', 'steps']),
  symbol('snakes', 'Snakes', ['snake', 'serpent']),
  symbol('water', 'Water'),
  symbol('old-house', 'Old house', ['house', 'home']),
];

const lastDream = (iso: string, over: Partial<HomeCardDream> = {}): HomeCardDream => ({
  id: '0d4b8a3e-6f0e-4d8e-9a43-2b8f5a1c7e10',
  title: 'The house with endless stairs',
  createdAt: new Date(iso),
  forYou: 'You keep climbing without arriving. What are you working toward right now?',
  symbols: ['serpent', 'lake'],
  hasImage: true,
  ...over,
});

const input = (over: Partial<HomeCardInputs> = {}): HomeCardInputs => ({
  now: MORNING,
  timeZone: TZ,
  week: [],
  lastDream: null,
  library: LIBRARY,
  ...over,
});

const kinds = (i: HomeCardInputs) => homeCards(i).map((c) => c.kind);

describe('home cards', () => {
  it('a new user in the morning: tell the dream, then the card of the day', () => {
    const cards = homeCards(input());
    expect(cards.map((c) => c.kind)).toEqual(['record_prompt', expect.any(String)]);
    expect(['symbol_of_day', 'tip']).toContain(cards[1]!.kind);
    expect(cards[0]!.action).toMatchObject({ target: 'record' });
  });

  it('a new user later in the day: the symbol of the day and a tip', () => {
    expect(kinds(input({ now: EVENING })).sort()).toEqual(['symbol_of_day', 'tip']);
  });

  it('day two: yesterday’s question, and "tell today’s dream" until it is told', () => {
    const yesterday = lastDream('2026-09-23T06:30:00Z');
    const cards = homeCards(input({ lastDream: yesterday, week: [] }));
    expect(cards[0]).toMatchObject({
      kind: 'dream_recap',
      overline: 'Yesterday’s dream',
      title: 'The house with endless stairs',
      text: 'What are you working toward right now?',
      image: { dream: yesterday.id },
      action: { target: 'dream', dreamId: yesterday.id },
    });
    expect(cards[1]!.kind).toBe('record_prompt');

    const toldToday = { createdAt: new Date('2026-09-24T06:00:00Z'), emotions: [], symbols: [] };
    expect(kinds(input({ lastDream: yesterday, week: [toldToday] }))[1]).not.toBe('record_prompt');
  });

  it('a pattern of the week comes first', () => {
    const week = [
      { createdAt: new Date('2026-09-22T06:00:00Z'), emotions: [], symbols: ['staircase'] },
      { createdAt: new Date('2026-09-23T06:00:00Z'), emotions: [], symbols: ['stairs'] },
    ];
    const [card] = homeCards(input({ week, lastDream: lastDream('2026-09-23T06:00:00Z') }));
    expect(card).toMatchObject({
      kind: 'pattern',
      text: 'Stairs appeared in 2 of your dreams this week.',
      image: { library: 'stairs' },
      action: { target: 'journal' },
    });
  });

  it('an older dream: its symbol in the Library, never again as the symbol of the day', () => {
    const old = lastDream('2026-09-10T06:00:00Z');
    for (let d = 0; d < 8; d++) {
      const now = new Date(EVENING.getTime() + d * 86_400_000);
      const cards = homeCards(input({ now, lastDream: { ...old } }));
      expect(cards[0]).toMatchObject({
        kind: 'dream_symbol',
        title: 'Snakes',
        action: { slug: 'snakes' },
      });
      expect(cards.filter((c) => c.action?.slug === 'snakes')).toHaveLength(1);
    }
  });

  it('a dream without a question or a known symbol leaves the cards of the day', () => {
    const plain = lastDream('2026-09-23T06:00:00Z', { forYou: 'Nothing to ask.', symbols: ['x'] });
    expect(kinds(input({ now: EVENING, lastDream: plain })).sort()).toEqual([
      'symbol_of_day',
      'tip',
    ]);
  });

  it('always one or two valid cards, every hour of every day', () => {
    const states: Array<Partial<HomeCardInputs>> = [
      {},
      { library: [] },
      { lastDream: lastDream('2026-09-23T06:00:00Z') },
      { lastDream: lastDream('2026-08-01T06:00:00Z') },
    ];
    for (const state of states)
      for (let h = 0; h < 24 * 14; h += 5) {
        const now = new Date(MORNING.getTime() + h * 3_600_000);
        const cards = homeCards(input({ ...state, now }));
        expect(cards.length).toBeGreaterThanOrEqual(1);
        expect(cards.length).toBeLessThanOrEqual(2);
        expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
        const shaped = cards.map((c) => ({
          ...c,
          imageUrl: null,
          action: c.action && { ...c.action, path: undefined, url: null },
        }));
        expect(HomeCardsSchema.safeParse({ cards: shaped }).success).toBe(true);
      }
  });

  it('the card of the day turns daily', () => {
    const days = Array.from({ length: 6 }, (_, d) =>
      homeCards(input({ now: new Date(EVENING.getTime() + d * 86_400_000) }))
        .map((c) => c.id)
        .join(),
    );
    expect(new Set(days).size).toBe(6);
  });
});

describe('home card helpers', () => {
  it('finds the closing question', () => {
    expect(closingQuestion('A long climb. What are you working toward?')).toBe(
      'What are you working toward?',
    );
    expect(closingQuestion('Is it fear? Or is it “hope?”')).toBe('Or is it “hope?”');
    expect(closingQuestion('No question here.')).toBeNull();
  });

  it('matches a dream symbol to the Library', () => {
    expect(librarySymbolFor('snake', LIBRARY)?.slug).toBe('snakes');
    expect(librarySymbolFor('Staircase', LIBRARY)?.slug).toBe('stairs');
    expect(librarySymbolFor('home', LIBRARY)?.slug).toBe('old-house');
    expect(librarySymbolFor('teacup', LIBRARY)).toBeNull();
  });

  it('every tip has a unique id, plain hyphens and an article path', () => {
    expect(new Set(HOME_TIPS.map((t) => t.id)).size).toBe(HOME_TIPS.length);
    for (const tip of HOME_TIPS) {
      expect(tip.path).toMatch(/^\/[a-z-]+\/[a-z-]+$/);
      expect(`${tip.title} ${tip.text}`).not.toMatch(/[—–]/);
    }
  });

  it('every tip opens an article the site has', () => {
    const articles = new URL('../../../../apps/site/src/content/articles', import.meta.url);
    for (const tip of HOME_TIPS)
      expect(existsSync(`${articles.pathname}${tip.path}.md`), tip.path).toBe(true);
  });
});
