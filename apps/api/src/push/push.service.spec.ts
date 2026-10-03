import { describe, expect, it } from 'vitest';
import { PREVIEW_CHARS, opening } from './push.service';

describe('the opening of an interpretation in a push', () => {
  it('keeps a short text whole and cuts a long one at a word', () => {
    expect(opening('  A short   reading. ')).toBe('A short reading.');
    const long = 'word '.repeat(60);
    const cut = opening(long);
    expect(cut.endsWith('word…')).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(PREVIEW_CHARS + 1);
  });

  it('drops a dangling comma or full stop before the ellipsis', () => {
    expect(opening('One, two, three, four.', 10)).toBe('One, two…');
  });
});
