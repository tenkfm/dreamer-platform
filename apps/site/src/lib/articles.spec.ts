import { describe, expect, it } from 'vitest';
import { readingMinutes, relatedTo } from './articles';

describe('readingMinutes', () => {
  it('counts words at 220 a minute, never below one', () => {
    expect(readingMinutes('word '.repeat(1100))).toBe(5);
    expect(readingMinutes('## A heading\n\nShort.')).toBe(1);
  });
});

describe('relatedTo', () => {
  const at = (id: string, category: string, day: number) => ({
    id,
    data: { category, published: new Date(2026, 9, day) },
  });
  const all = [
    at('a', 'nightmares', 1),
    at('b', 'nightmares', 5),
    at('c', 'dream-science', 9),
    at('d', 'nightmares', 3),
    at('e', 'dream-science', 2),
  ];

  it('offers the same section first, newest first, then the rest, never itself', () => {
    expect(relatedTo(all[0]!, all).map((a) => a.id)).toEqual(['b', 'd', 'c']);
    expect(relatedTo(all[2]!, all, 2).map((a) => a.id)).toEqual(['e', 'b']);
  });
});
