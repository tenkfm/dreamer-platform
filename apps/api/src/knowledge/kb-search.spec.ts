import { describe, expect, it } from 'vitest';
import { searchFindings, type IndexedFinding } from './kb-search';

const finding = (
  id: string,
  vector: number[],
  extra: Partial<IndexedFinding> = {},
): IndexedFinding => ({
  id,
  claim: 'c',
  population: 'p',
  method: 'survey',
  domain: 'psyche',
  topics: [],
  conditions: [],
  symbols: [],
  appUse: 'a',
  strength: 'low',
  vector,
  source: { title: 't', year: 2020, journal: null, url: null, doi: null },
  ...extra,
});

describe('searchFindings', () => {
  const none = { topics: [], symbols: [], known: {} };

  it('ranks by similarity and keeps the top k', () => {
    const found = searchFindings(
      [finding('far', [0, 1]), finding('near', [1, 0]), finding('mid', [0.7, 0.7])],
      [1, 0],
      none,
      2,
    );
    expect(found.map((f) => f.id)).toEqual(['near', 'mid']);
  });

  it('lifts shared symbols and topics, and pushes down cards for a group the person is not in', () => {
    const cards = [
      finding('plain', [0.9, 0.1]),
      finding('teeth', [0.88, 0.12], { symbols: ['teeth-falling-out'] }),
      finding('pregnant', [0.95, 0.05], { conditions: ['pregnancy'] }),
    ];
    const found = searchFindings(
      cards,
      [1, 0],
      { topics: [], symbols: ['teeth-falling-out'], known: { pregnancy: false } },
      3,
    );
    expect(found.map((f) => f.id)).toEqual(['teeth', 'plain', 'pregnant']);
  });
});
