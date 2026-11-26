import { describe, expect, it } from 'vitest';
import { lensFromReading } from './interpretation.service';

const sentence = (n: number) => `${Array.from({ length: n - 1 }, () => 'word').join(' ')} end.`;

describe('lensFromReading', () => {
  it('keeps whole sentences within 140 words', () => {
    const text = lensFromReading(Array.from({ length: 10 }, () => sentence(20)).join(' '));
    expect(text?.split(/\s+/)).toHaveLength(140);
    expect(text?.endsWith('end.')).toBe(true);
  });

  it('gives nothing below the lens minimum, so the usual lens stays', () => {
    expect(lensFromReading(sentence(20))).toBeNull();
  });
});
