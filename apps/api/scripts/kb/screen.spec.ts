import {
  relevance,
  sampleSizeOf,
  strengthOf,
  studyTypeOf,
  symbolMatchers,
  symbolsOf,
  tierOf,
  topicsOf,
} from './screen';
import { abstractOf } from './fetch-papers';

const paper = (title: string, abstract: string | null = null) => ({
  title,
  abstract,
  type: 'article',
  source_type: 'journal',
  retracted: false,
  license: null,
});

describe('knowledge base screening', () => {
  it('keeps papers about dreams and drops the rest', () => {
    expect(relevance(paper('Nightmare frequency and stress in students')).ok).toBe(true);
    expect(relevance(paper('The American dream and income mobility'))).toEqual({
      ok: false,
      reason: 'not_about_dreams',
    });
    expect(relevance(paper('REM sleep', 'We studied dreams. Dream reports were coded.')).ok).toBe(
      true,
    );
    expect(relevance({ ...paper('Lucid dreams'), retracted: true })).toEqual({
      ok: false,
      reason: 'retracted',
    });
    expect(relevance(paper('Dream-like states in rats after REM deprivation'))).toEqual({
      ok: false,
      reason: 'animal_study',
    });
    expect(
      relevance(paper('I have a DREAM: p53 and the cell cycle', 'DREAM complex represses genes.'))
        .ok,
    ).toBe(false);
    expect(
      relevance(paper('Dreams of students', 'Sleep quality was measured in 200 students.')).ok,
    ).toBe(false);
    expect(relevance(paper('Dreams of students', 'We collected 200 dream reports.')).ok).toBe(true);
    expect(
      relevance(paper('Photocatalysis - the untamed dream', 'Water splitting with light.')).ok,
    ).toBe(false);
    expect(
      relevance({
        ...paper('Gravity in dream-space', 'Dreams of falling. Dream reports.'),
        doi: '10.5281/zenodo.18366632',
      }),
    ).toEqual({ ok: false, reason: 'not_peer_reviewed' });
    expect(
      relevance({ ...paper('Dreams of students', 'Dream reports. Dreams.'), type: 'dissertation' }),
    ).toEqual({
      ok: false,
      reason: 'publication_type',
    });
    expect(relevance(paper('Prazosin for nightmares: a placebo-controlled trial')).ok).toBe(false);
  });

  it('puts only open licences we may quote in tier A', () => {
    expect(tierOf('cc-by')).toBe('A');
    expect(tierOf('cc0')).toBe('A');
    expect(tierOf('cc-by-nc')).toBe('B');
    expect(tierOf(null)).toBe('B');
  });

  it('reads the study type, sample size and strength from the metadata', () => {
    expect(
      studyTypeOf({ title: 'Nightmares: a meta-analysis', abstract: null, type: 'article' }),
    ).toBe('meta_analysis');
    expect(studyTypeOf({ title: 'Lucid dreaming', abstract: null, type: 'review' })).toBe('review');
    expect(sampleSizeOf('A survey (N = 1,203) of adults and 45 students.')).toBe(1203);
    expect(sampleSizeOf('We asked 2,019 participants about their dreams.')).toBe(2019);
    expect(sampleSizeOf('Since 2010 dream research grew.')).toBeNull();
    expect(sampleSizeOf('Survivors of the tsunami in 2004 with Swedish subjects.')).toBeNull();
    expect(sampleSizeOf('1612 diary dreams reported by 425 participants')).toBe(425);
    expect(strengthOf('meta_analysis', null)).toBe('high');
    expect(strengthOf('study', 1500)).toBe('high');
    expect(strengthOf('study', 40)).toBe('low');
    expect(strengthOf('review', null)).toBe('medium');
  });

  it('tags topics and library symbols', () => {
    expect(topicsOf({ title: 'Imagery rehearsal therapy for nightmares', abstract: null })).toEqual(
      expect.arrayContaining(['nightmares', 'irt']),
    );
    const matchers = symbolMatchers([
      { slug: 'snake', title: 'Snake', synonyms: ['serpent'] },
      { slug: 'teeth-falling-out', title: 'Teeth falling out', synonyms: ['teeth'] },
      { slug: 'mirror', title: 'A mirror', synonyms: ['looking glass'] },
    ]);
    expect(symbolsOf('In the dream the mirror cracked', matchers)).toEqual(['mirror']);
    expect(symbolsOf('Dreams of serpents and teeth', matchers)).toEqual([
      'snake',
      'teeth-falling-out',
    ]);
    expect(symbolsOf('Snakeskin patterns in dreams', matchers)).toEqual([]);
    expect(symbolsOf('Key findings: teeth decay. Dreams were rare.', matchers)).toEqual([]);
  });

  it('rebuilds an OpenAlex abstract from its inverted index', () => {
    expect(abstractOf({ Dreams: [0], matter: [2], still: [1] })).toBe('Dreams still matter');
    expect(abstractOf(null)).toBeNull();
  });
});
