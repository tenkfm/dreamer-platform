import { describe, expect, it } from 'vitest';
import {
  KB_CONDITIONS,
  KbFindingSchema,
  kbNotPeerReviewed,
  kbOnly,
  kbPublicationAllowed,
  kbTierOf,
} from './knowledge';

describe('knowledge base rules', () => {
  it('keeps and quotes only open licences (tier A)', () => {
    expect(kbTierOf('cc-by')).toBe('A');
    expect(kbTierOf('public-domain')).toBe('A');
    expect(kbTierOf('cc-by-nc')).toBe('B');
    expect(kbTierOf('other-oa')).toBe('B');
    expect(kbTierOf(null)).toBe('B');
  });

  it('leaves out preprints without peer review', () => {
    expect(kbNotPeerReviewed('10.5281/zenodo.18366632', null)).toBe(true);
    expect(kbNotPeerReviewed('10.31234/osf.io/37rgk', null)).toBe(true);
    expect(kbNotPeerReviewed(null, 'https://www.biorxiv.org/content/1')).toBe(true);
    expect(kbNotPeerReviewed('10.1111/jsr.13655', null)).toBe(false);
  });

  it('takes reviewed articles, reviews and books only', () => {
    expect(kbPublicationAllowed('article', 'journal')).toBe(true);
    expect(kbPublicationAllowed('book-chapter', 'ebook platform')).toBe(true);
    expect(kbPublicationAllowed('dissertation', 'repository')).toBe(false);
    expect(kbPublicationAllowed('conference-abstract', 'journal')).toBe(false);
    expect(kbPublicationAllowed('article', 'repository')).toBe(false);
    expect(kbPublicationAllowed(null, 'journal')).toBe(false);
  });

  it('drops values outside a closed list', () => {
    expect(kbOnly(KB_CONDITIONS, ['grief', 'teeth_grinding', 'stress'])).toEqual([
      'grief',
      'stress',
    ]);
  });

  it('accepts a well-formed card and refuses one off the lists', () => {
    const card = {
      id: 'W1-1',
      sourceId: 'W1',
      claim: 'Recurring dreams were associated with lower well-being in young adults.',
      population: '52 young adults',
      method: 'diary',
      domain: 'psyche',
      topics: ['recurring'],
      conditions: ['recurring_dream'],
      symbols: [],
      appUse: 'Context for a dream that keeps coming back.',
      strength: 'low',
      check: 'keep',
    };
    expect(KbFindingSchema.safeParse(card).success).toBe(true);
    expect(KbFindingSchema.safeParse({ ...card, conditions: ['teeth_grinding'] }).success).toBe(
      false,
    );
  });
});
