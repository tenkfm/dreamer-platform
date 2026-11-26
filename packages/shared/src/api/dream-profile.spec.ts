import { describe, expect, it } from 'vitest';
import {
  DREAM_PROFILE_MIN_DREAMS,
  DreamCodesSchema,
  HVDC_NORMS,
  dreamProfile,
} from './dream-profile';

const dream = (codes: Record<string, number> = {}) => DreamCodesSchema.parse(codes);

describe('dream profile', () => {
  it('waits for enough dreams', () => {
    const profile = dreamProfile([dream({ maleCharacters: 1 })]);
    expect(profile).toMatchObject({ dreams: 1, ready: false, indicators: [] });
    expect(profile.source.sample).toMatch(/American college students/);
  });

  it('sums the counts over the dreams, like the norms', () => {
    const dreams = Array.from({ length: DREAM_PROFILE_MIN_DREAMS }, (_, i) =>
      dream({
        maleCharacters: 1,
        femaleCharacters: i < 5 ? 1 : 0,
        familiarCharacters: 1,
        unfamiliarCharacters: 1,
        aggressions: i < 3 ? 1 : 0,
        negativeEmotions: 1,
      }),
    );
    const by = Object.fromEntries(dreamProfile(dreams).indicators.map((i) => [i.key, i]));
    expect(by.malePercent).toMatchObject({ you: 66.67, norm: HVDC_NORMS.malePercent.combined });
    expect(by.familiarityPercent?.you).toBe(50);
    expect(by.dreamsWithAggression?.you).toBe(30);
    expect(by.aggressionPerCharacter?.you).toBe(0.15);
    expect(by.negativeEmotionsPercent?.you).toBe(100);
    // Nothing to count it on: no settings coded.
    expect(by.indoorSettingPercent?.you).toBeNull();
  });

  it('reads a sloppy model answer as zero rather than failing', () => {
    expect(DreamCodesSchema.parse({ maleCharacters: -2, friends: 'many' }).maleCharacters).toBe(0);
  });
});
