import { describe, expect, it } from 'vitest';
import { hasAccess } from './access';
import { LENSES } from './enums';
import { estimateReadingSeconds, otherLenses } from './lens';
import { LIBRARY_SYMBOLS, searchSymbols } from './library';
import { DEFAULT_PLAN, PLANS, formatPrice, monthlyEquivalentCents } from './plans';
import { DraftInputSchema, InterpretationSchema, SymbolDetailSchema } from './schemas';

describe('plans', () => {
  it('prices the paywall as designed', () => {
    expect(DEFAULT_PLAN).toBe('YEARLY');
    expect(formatPrice(PLANS.YEARLY.priceCents)).toBe('$39.99');
    expect(formatPrice(PLANS.WEEKLY.priceCents)).toBe('$6.99');
    expect(formatPrice(monthlyEquivalentCents(PLANS.YEARLY))).toBe('$3.33');
    expect(PLANS.YEARLY.trialDays).toBe(7);
    expect(PLANS.WEEKLY.trialDays).toBe(0);
  });

  it('spreads a weekly price over a month', () => {
    expect(monthlyEquivalentCents(PLANS.WEEKLY)).toBe(3029);
  });
});

describe('access', () => {
  it('is granted by an active or trialing subscription only', () => {
    expect(hasAccess({ status: 'ACTIVE' })).toBe(true);
    expect(hasAccess({ status: 'TRIALING' })).toBe(true);
    expect(hasAccess({ status: 'PAST_DUE' })).toBe(false);
    expect(hasAccess({ status: 'CANCELED' })).toBe(false);
    expect(hasAccess({ status: 'NONE' })).toBe(false);
    expect(hasAccess(null)).toBe(false);
  });
});

describe('lenses', () => {
  it('lists the two other lenses in catalogue order', () => {
    expect(otherLenses('SPIRITUAL')).toEqual(['PSYCHOLOGY', 'DREAM_BOOK']);
    for (const lens of LENSES) expect(otherLenses(lens)).toHaveLength(2);
  });

  it('estimates a read-aloud length from the word count', () => {
    expect(estimateReadingSeconds('one two three four five six seven eight nine ten')).toBe(4);
    expect(estimateReadingSeconds('   ')).toBe(1);
  });
});

describe('library', () => {
  it('ships valid content with unique ids', () => {
    for (const symbol of LIBRARY_SYMBOLS) expect(SymbolDetailSchema.parse(symbol)).toEqual(symbol);
    expect(new Set(LIBRARY_SYMBOLS.map((s) => s.id)).size).toBe(LIBRARY_SYMBOLS.length);
  });

  it('opens on the eight most searched dreams', () => {
    expect(searchSymbols(LIBRARY_SYMBOLS, '', 'POPULAR').map((s) => s.title)).toEqual([
      'Teeth falling out',
      'Falling',
      'Your ex',
      'Being chased',
      'Water',
      'Flying',
      'Snakes',
      'Pregnancy',
    ]);
  });

  it('searches titles and meanings across categories', () => {
    expect(searchSymbols(LIBRARY_SYMBOLS, 'TEETH', 'ANIMALS').map((s) => s.id)).toEqual([
      'teeth-falling-out',
    ]);
    expect(searchSymbols(LIBRARY_SYMBOLS, 'roots').map((s) => s.id)).toEqual(['old-house']);
    expect(searchSymbols(LIBRARY_SYMBOLS, 'zzz')).toEqual([]);
  });

  it('returns tiles without the long description', () => {
    expect(searchSymbols(LIBRARY_SYMBOLS, 'falling')[0]).not.toHaveProperty('description');
  });
});

describe('schemas', () => {
  it('rejects an interpretation missing a lens', () => {
    const reading = { text: 'x', audioSeconds: 10 };
    const result = InterpretationSchema.safeParse({
      lenses: { PSYCHOLOGY: reading, SPIRITUAL: reading },
      forYou: 'y',
      symbols: [{ key: 'k', title: 't', meaning: 'm', icon: 'stairs' }],
    });
    expect(result.success).toBe(false);
  });

  it('trims a transcript and refuses an empty one', () => {
    expect(DraftInputSchema.safeParse({ transcript: '   ', details: null }).success).toBe(false);
    expect(DraftInputSchema.parse({ transcript: ' dream ', details: null }).transcript).toBe(
      'dream',
    );
  });
});
