import { z } from 'zod';

/*
  The dream profile (BE-17.7): a person's dreams against the Hall/Van de Castle
  norms - 500 dreams of 100 men and 491 of 100 women, American college students
  (Case Western Reserve University, the 1940s-50s; Hall & Van de Castle, 1966). The
  numbers are the published normative table; the app always says whose dreams they
  are, because an American student sample of the 1950s is not a standard for anyone.

  Per dream the model counts a simplified HVDC coding (characters, social
  interactions, settings, emotions, success and failure); the profile sums the
  counts over the person's dreams and computes the same indicators as the norms.
*/

export const HVDC_SOURCE = {
  title: 'Hall & Van de Castle (1966), The Content Analysis of Dreams - normative tables',
  url: 'https://dreams.ucsc.edu/Norms/main.html',
  sample: '500 dreams of 100 men and 491 of 100 women, American college students, 1940s-1950s',
} as const;

export const HVDC_INDICATORS = [
  'malePercent',
  'familiarityPercent',
  'friendsPercent',
  'animalPercent',
  'aggressionPerCharacter',
  'friendlinessPerCharacter',
  'aggressionFriendlinessPercent',
  'indoorSettingPercent',
  'familiarSettingPercent',
  'negativeEmotionsPercent',
  'dreamsWithAggression',
  'dreamsWithFriendliness',
  'dreamsWithSexuality',
  'dreamsWithMisfortune',
  'dreamsWithSuccess',
  'dreamsWithFailure',
] as const;
export type HvdcIndicator = (typeof HVDC_INDICATORS)[number];

interface Norm {
  label: string;
  /** percent: 0-100; index: per character. */
  unit: 'percent' | 'index';
  male: number;
  female: number;
  combined: number;
}

/** The published table (dreams.ucsc.edu/Norms/main.html), "Male / Female / Combined". */
export const HVDC_NORMS: Record<HvdcIndicator, Norm> = {
  malePercent: {
    label: 'Men among the people in dreams',
    unit: 'percent',
    male: 67,
    female: 48,
    combined: 57,
  },
  familiarityPercent: {
    label: 'Familiar people',
    unit: 'percent',
    male: 45,
    female: 58,
    combined: 52,
  },
  friendsPercent: {
    label: 'Friends among the people',
    unit: 'percent',
    male: 31,
    female: 37,
    combined: 35,
  },
  animalPercent: {
    label: 'Animals among the characters',
    unit: 'percent',
    male: 6,
    female: 4,
    combined: 5,
  },
  aggressionPerCharacter: {
    label: 'Aggression per character',
    unit: 'index',
    male: 0.34,
    female: 0.24,
    combined: 0.28,
  },
  friendlinessPerCharacter: {
    label: 'Friendliness per character',
    unit: 'index',
    male: 0.21,
    female: 0.22,
    combined: 0.21,
  },
  aggressionFriendlinessPercent: {
    label: 'Aggression out of aggression and friendliness',
    unit: 'percent',
    male: 59,
    female: 51,
    combined: 55,
  },
  indoorSettingPercent: {
    label: 'Indoor settings',
    unit: 'percent',
    male: 48,
    female: 61,
    combined: 55,
  },
  familiarSettingPercent: {
    label: 'Familiar settings',
    unit: 'percent',
    male: 62,
    female: 79,
    combined: 69,
  },
  negativeEmotionsPercent: {
    label: 'Negative among the emotions',
    unit: 'percent',
    male: 80,
    female: 80,
    combined: 80,
  },
  dreamsWithAggression: {
    label: 'Dreams with aggression',
    unit: 'percent',
    male: 47,
    female: 44,
    combined: 45,
  },
  dreamsWithFriendliness: {
    label: 'Dreams with friendliness',
    unit: 'percent',
    male: 38,
    female: 42,
    combined: 40,
  },
  dreamsWithSexuality: {
    label: 'Dreams with sexuality',
    unit: 'percent',
    male: 12,
    female: 4,
    combined: 8,
  },
  dreamsWithMisfortune: {
    label: 'Dreams with a misfortune',
    unit: 'percent',
    male: 36,
    female: 33,
    combined: 35,
  },
  dreamsWithSuccess: {
    label: 'Dreams with a success',
    unit: 'percent',
    male: 15,
    female: 8,
    combined: 11,
  },
  dreamsWithFailure: {
    label: 'Dreams with a failure',
    unit: 'percent',
    male: 15,
    female: 10,
    combined: 12,
  },
};

const count = z.number().int().min(0).max(50).catch(0);

/** One dream's simplified HVDC coding - counts only, never text. */
export const DreamCodesSchema = z.object({
  maleCharacters: count,
  femaleCharacters: count,
  familiarCharacters: count,
  unfamiliarCharacters: count,
  friends: count,
  animals: count,
  aggressions: count,
  friendliness: count,
  sexuality: count,
  misfortunes: count,
  successes: count,
  failures: count,
  indoorSettings: count,
  outdoorSettings: count,
  familiarSettings: count,
  unfamiliarSettings: count,
  positiveEmotions: count,
  negativeEmotions: count,
});
export type DreamCodes = z.infer<typeof DreamCodesSchema>;

/** Dreams needed before the profile means anything. */
export const DREAM_PROFILE_MIN_DREAMS = 10;

export const DreamProfileIndicatorSchema = z.object({
  key: z.enum(HVDC_INDICATORS),
  label: z.string(),
  unit: z.enum(['percent', 'index']),
  /** null when the dreams had nothing to count it on (no characters, say). */
  you: z.number().nullable(),
  norm: z.number(),
});

/** GET /v1/insights/dream-profile */
export const DreamProfileSchema = z.object({
  dreams: z.number().int(),
  minDreams: z.number().int(),
  /** false until `minDreams` coded dreams: `indicators` is then empty. */
  ready: z.boolean(),
  indicators: z.array(DreamProfileIndicatorSchema),
  source: z.object({ title: z.string(), url: z.string(), sample: z.string() }),
});
export type DreamProfile = z.infer<typeof DreamProfileSchema>;

const ratio = (part: number, whole: number, scale = 100) =>
  whole > 0 ? Math.round((part / whole) * scale * 100) / 100 : null;

/** The person's indicators from their dreams' codes, against the combined norms. */
export function dreamProfile(codes: readonly DreamCodes[]): DreamProfile {
  const ready = codes.length >= DREAM_PROFILE_MIN_DREAMS;
  const sum = (key: keyof DreamCodes) => codes.reduce((n, c) => n + c[key], 0);
  const share = (key: keyof DreamCodes) =>
    ratio(codes.filter((c) => c[key] > 0).length, codes.length);
  const humans = sum('familiarCharacters') + sum('unfamiliarCharacters');
  const characters = humans + sum('animals');
  const you: Record<HvdcIndicator, number | null> = {
    malePercent: ratio(sum('maleCharacters'), sum('maleCharacters') + sum('femaleCharacters')),
    familiarityPercent: ratio(sum('familiarCharacters'), humans),
    friendsPercent: ratio(sum('friends'), humans),
    animalPercent: ratio(sum('animals'), characters),
    aggressionPerCharacter: ratio(sum('aggressions'), characters, 1),
    friendlinessPerCharacter: ratio(sum('friendliness'), characters, 1),
    aggressionFriendlinessPercent: ratio(
      sum('aggressions'),
      sum('aggressions') + sum('friendliness'),
    ),
    indoorSettingPercent: ratio(
      sum('indoorSettings'),
      sum('indoorSettings') + sum('outdoorSettings'),
    ),
    familiarSettingPercent: ratio(
      sum('familiarSettings'),
      sum('familiarSettings') + sum('unfamiliarSettings'),
    ),
    negativeEmotionsPercent: ratio(
      sum('negativeEmotions'),
      sum('negativeEmotions') + sum('positiveEmotions'),
    ),
    dreamsWithAggression: share('aggressions'),
    dreamsWithFriendliness: share('friendliness'),
    dreamsWithSexuality: share('sexuality'),
    dreamsWithMisfortune: share('misfortunes'),
    dreamsWithSuccess: share('successes'),
    dreamsWithFailure: share('failures'),
  };
  return {
    dreams: codes.length,
    minDreams: DREAM_PROFILE_MIN_DREAMS,
    ready,
    indicators: ready
      ? HVDC_INDICATORS.map((key) => ({
          key,
          label: HVDC_NORMS[key].label,
          unit: HVDC_NORMS[key].unit,
          you: you[key],
          norm: HVDC_NORMS[key].combined,
        }))
      : [],
    source: { ...HVDC_SOURCE },
  };
}
