import { LENSES, type Lens } from './enums';

/** The two lenses shown under "Other perspectives", in catalogue order. */
export function otherLenses(main: Lens): Lens[] {
  return LENSES.filter((lens) => lens !== main);
}

/** Steps of the "Reading your dream" screen; the interpret job reports one per stage. */
export const ANALYSIS_STEP_COUNT = 4;

/** Words per second of a calm read-aloud voice (speech rate ~0.95). */
const WORDS_PER_SECOND = 2.3;

/** Read-aloud length for a text when no audio file tells us better. */
export function estimateReadingSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_SECOND));
}
