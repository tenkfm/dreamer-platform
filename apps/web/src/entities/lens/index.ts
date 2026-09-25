import { LENSES, type Lens } from '@dreamer/shared/web';

/** Display copy of each lens (Quiz 2, Settings, Interpretation). */
export const LENS_META: Record<Lens, { title: string; description: string }> = {
  PSYCHOLOGY: { title: 'Psychology', description: 'What your mind is working through' },
  SPIRITUAL: { title: 'Spiritual', description: 'Signs, symbols and inner guidance' },
  DREAM_BOOK: { title: 'Dream book', description: 'Classic meanings of dream symbols' },
};

/** Options for a lens radio group, in catalogue order. */
export const LENS_OPTIONS = LENSES.map((lens) => ({ value: lens, ...LENS_META[lens] }));

export function lensTitle(lens: Lens): string {
  return LENS_META[lens].title;
}
