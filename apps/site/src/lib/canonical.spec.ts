import { describe, expect, it } from 'vitest';
import { canonicalPath } from './canonical';

describe('canonicalPath', () => {
  it('drops .html, index and trailing slashes', () => {
    expect(canonicalPath('/index.html')).toBe('/');
    expect(canonicalPath('/')).toBe('/');
    expect(canonicalPath('')).toBe('/');
    expect(canonicalPath('/articles.html')).toBe('/articles');
    expect(canonicalPath('/dream-meaning/snakes.html')).toBe('/dream-meaning/snakes');
    expect(canonicalPath('/dream-meaning/snakes')).toBe('/dream-meaning/snakes');
    expect(canonicalPath('/dream-meaning/')).toBe('/dream-meaning');
  });
});
