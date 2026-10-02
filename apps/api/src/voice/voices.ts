import type { VoiceGender } from '@dreamer/shared';

/*
  The voices a user can pick (Settings -> Voice), chosen from the ElevenLabs
  account's voices (October 2026): English voices calm enough to read a
  dream, then character voices for a dream told as a story. Default: Eve.
  Left out: the Russian and German voices, the old brand voice (Sarah,
  EXAVITQu4vr4xnSDxMaL) and Clint (W. Clint Oxley), both found unpleasant -
  a profile that picked Clint reads in the default now; dreams voiced by him
  keep his voice. The app
  sees our ids only; a provider voice can be swapped under the same id.
  Adding a voice: it must be in the account's "My Voices" (library voices
  are added there first); the worker makes its preview on the next start.
*/

export interface CatalogVoice {
  id: string;
  elevenLabsId: string;
  name: string;
  gender: VoiceGender;
  accent: string;
  description: string;
}

export const DEFAULT_VOICE = 'eve';

export const VOICES: readonly CatalogVoice[] = [
  {
    id: 'eve',
    elevenLabsId: 'G4Wh6MqJNTzYtuAeMqv5',
    name: 'Eve',
    gender: 'female',
    accent: 'american',
    description: 'Warm audiobook narrator',
  },
  {
    id: 'george',
    elevenLabsId: 'JBFqnCBsd6RMkjVDRZzb',
    name: 'George',
    gender: 'male',
    accent: 'british',
    description: 'Warm storyteller',
  },
  {
    id: 'brian',
    elevenLabsId: 'nPczCjzI2devNBz1zQrb',
    name: 'Brian',
    gender: 'male',
    accent: 'american',
    description: 'Deep and comforting',
  },
  {
    id: 'bill',
    elevenLabsId: 'pqHfZKP75CvOlQylNhV4',
    name: 'Bill',
    gender: 'male',
    accent: 'american',
    description: 'Wise and mature',
  },
  {
    id: 'eric',
    elevenLabsId: 'cjVigY5qzO86Huf0OWal',
    name: 'Eric',
    gender: 'male',
    accent: 'american',
    description: 'Smooth and trustworthy',
  },
  {
    id: 'daniel',
    elevenLabsId: 'onwK4e9ZLuTAKqWW03F9',
    name: 'Daniel',
    gender: 'male',
    accent: 'british',
    description: 'Steady and clear',
  },
  {
    id: 'roger',
    elevenLabsId: 'CwhRBWXzGAHq8TQ4Fs17',
    name: 'Roger',
    gender: 'male',
    accent: 'american',
    description: 'Laid-back and resonant',
  },
  {
    id: 'will',
    elevenLabsId: 'bIHbv24MWmeRgasZH58o',
    name: 'Will',
    gender: 'male',
    accent: 'american',
    description: 'Relaxed and easygoing',
  },
  {
    id: 'chris',
    elevenLabsId: 'iP95p4xoKVk53GoZ742B',
    name: 'Chris',
    gender: 'male',
    accent: 'american',
    description: 'Natural and down-to-earth',
  },
  {
    id: 'lauren',
    elevenLabsId: 'v8DWAeuEGQSfwxqdH9t2',
    name: 'Lauren',
    gender: 'female',
    accent: 'american',
    description: 'Soft, elegant and calm',
  },
  {
    id: 'lily',
    elevenLabsId: 'pFZP5JQG7iQjIQuC4Bku',
    name: 'Lily',
    gender: 'female',
    accent: 'british',
    description: 'Velvety and warm',
  },
  {
    id: 'tessa',
    elevenLabsId: 'USEQXnsXRJlw2k9LUzG4',
    name: 'Tessa',
    gender: 'female',
    accent: 'british',
    description: 'Wise and mystical',
  },
  {
    id: 'bella',
    elevenLabsId: 'hpp4J3VqNfWAUOO0d1Us',
    name: 'Bella',
    gender: 'female',
    accent: 'american',
    description: 'Bright and warm',
  },
  {
    id: 'matilda',
    elevenLabsId: 'XrExE9yKIg1WjnnlVkGX',
    name: 'Matilda',
    gender: 'female',
    accent: 'american',
    description: 'Clear, pleasing alto',
  },
  {
    id: 'alice',
    elevenLabsId: 'Xb7hH8MSUJpSbSDYk0k2',
    name: 'Alice',
    gender: 'female',
    accent: 'british',
    description: 'Clear and friendly',
  },
  {
    id: 'river',
    elevenLabsId: 'SAz9YHcvj6GT2YYXdXww',
    name: 'River',
    gender: 'neutral',
    accent: 'american',
    description: 'Relaxed and gender-neutral',
  },
  // Characters: voices with a role to play, for dreams told as a story.
  {
    id: 'victor',
    elevenLabsId: 'cPoqAvGWCPfCfyPMwe4z',
    name: 'Victor',
    gender: 'male',
    accent: 'american',
    description: 'Deep, ancient and ominous',
  },
  {
    id: 'darth',
    elevenLabsId: 'G3zrXA9moYrFCgwBAvxJ',
    name: 'Darth',
    gender: 'male',
    accent: 'american',
    description: 'Dark and commanding',
  },
  {
    id: 'edward',
    elevenLabsId: 'zYcjlYFOd3taleS0gkk3',
    name: 'Edward',
    gender: 'male',
    accent: 'american',
    description: 'Loud, confident and cocky',
  },
  {
    id: 'callum',
    elevenLabsId: 'N2lVS1w4EtoT3dr4eOWO',
    name: 'Callum',
    gender: 'male',
    accent: 'american',
    description: 'Husky trickster',
  },
  {
    id: 'harry',
    elevenLabsId: 'SOYHLrjzK2X1ezoPC6cr',
    name: 'Harry',
    gender: 'male',
    accent: 'american',
    description: 'Fierce warrior',
  },
  {
    id: 'david',
    elevenLabsId: '0hh7H4ZVAtaGpm1VZyEN',
    name: 'David',
    gender: 'male',
    accent: 'southern',
    description: 'Deep southern drawl',
  },
  {
    id: 'terry',
    elevenLabsId: 'wo6udizrrtpIxWGp2qJk',
    name: 'Terry',
    gender: 'male',
    accent: 'british',
    description: 'Husky northern character',
  },
  {
    id: 'juliet',
    elevenLabsId: 'Zcmn5ok6KSaf2Tikziif',
    name: 'Juliet',
    gender: 'female',
    accent: 'american',
    description: 'Cold and menacing',
  },
  {
    id: 'cruella',
    elevenLabsId: 'WMKg7TxPpPWCryaXE42r',
    name: 'Cruella',
    gender: 'female',
    accent: 'british',
    description: 'Haughty and dangerously charming',
  },
  {
    id: 'blondie',
    elevenLabsId: 'si0svtk05vPEuvwAW93c',
    name: 'Blondie',
    gender: 'female',
    accent: 'british',
    description: 'Intense and dramatic',
  },
  {
    id: 'sarah',
    elevenLabsId: 'emSmWzY0c0xtx5IFMCVv',
    name: 'Sarah',
    gender: 'neutral',
    accent: 'american',
    description: 'Young, fun and open-minded',
  },
];

export function catalogVoice(id: string | null | undefined): CatalogVoice | null {
  return VOICES.find((v) => v.id === id) ?? null;
}

/** The voice a profile reads in: its pick while it is in the catalog, else the default. */
export function voiceOrDefault(id: string | null | undefined): CatalogVoice {
  return catalogVoice(id) ?? catalogVoice(DEFAULT_VOICE)!;
}
