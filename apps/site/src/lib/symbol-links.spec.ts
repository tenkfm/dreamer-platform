import { describe, expect, it } from 'vitest';
import { articleFor, stem, symbolIndex } from './symbol-links';

const article = (id: string, title = id) =>
  ({ id, data: { title } }) as unknown as Parameters<typeof symbolIndex>[0][number];

describe('symbolIndex', () => {
  it('keeps the image words of dream-meaning URLs, specific articles first', () => {
    const index = symbolIndex([
      article('dream-meaning/killing-a-snake'),
      article('dream-meaning/snakes'),
      article('sleep/vivid-dreams'),
      article('dream-meaning/teeth-falling-out-spiritual-meaning'),
    ]);
    expect(index.map((a) => a.url)).toEqual([
      '/dream-meaning/snakes',
      '/dream-meaning/killing-a-snake',
      '/dream-meaning/teeth-falling-out-spiritual-meaning',
    ]);
    expect(index[0]).toMatchObject({ terms: ['snake'], hub: true });
    expect(index[1]!.terms).toEqual(['killing', 'snake']);
  });
});

describe('articleFor', () => {
  const index = symbolIndex([
    article('dream-meaning/snakes'),
    article('dream-meaning/killing-a-snake'),
    article('dream-meaning/teeth-falling-out'),
    article('dream-meaning/wolves'),
    article('dream-meaning/teeth-breaking'),
  ]);

  it('finds the article of a symbol, the most specific first', () => {
    expect(articleFor('A black snake', index)?.url).toBe('/dream-meaning/snakes');
    expect(articleFor('Killing the snake', index)?.url).toBe('/dream-meaning/killing-a-snake');
    expect(articleFor('Loose tooth', index)?.url).toBe('/dream-meaning/teeth-falling-out');
    // A tie goes to the cluster's hub.
    expect(articleFor('Teeth', index)?.url).toBe('/dream-meaning/teeth-falling-out');
    expect(articleFor('Teeth breaking apart', index)?.url).toBe('/dream-meaning/teeth-breaking');
    expect(articleFor('Wolf at the door', index)?.url).toBe('/dream-meaning/wolves');
    expect(articleFor('Grandmother', index)).toBeNull();
    expect(stem('stories')).toBe('story');
    expect(stem('glass')).toBe('glass');
  });
});
