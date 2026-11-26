import { z } from 'zod';

/*
  Closed vocabularies of the API. The values are the iOS enums' raw values
  (lowerCamelCase) and the Prisma enum values, so all three sides decode the
  same strings with no mapping. Order is display order.
*/

/** Interpretation lens. The profile's one is the main reading; the other two are alternatives. */
export const LENSES = ['psychology', 'spiritual', 'dreamBook'] as const;
export const LensSchema = z.enum(LENSES);
export type Lens = z.infer<typeof LensSchema>;
export const LENS_TITLES: Record<Lens, string> = {
  psychology: 'Psychology',
  spiritual: 'Spiritual',
  dreamBook: 'Dream book',
};

/** Details screen chips. */
export const EMOTIONS = ['fear', 'joy', 'anxiety', 'calm', 'confusion'] as const;
export const EmotionSchema = z.enum(EMOTIONS);
export type Emotion = z.infer<typeof EmotionSchema>;

/** "Have you had this dream before?" */
export const RECURRENCES = ['never', 'sometimes', 'often'] as const;
export const RecurrenceSchema = z.enum(RECURRENCES);
export type Recurrence = z.infer<typeof RecurrenceSchema>;

/** Quiz 1 - "What brings you to Dreamer?" */
export const GOALS = ['understand', 'recurring', 'someone', 'remember'] as const;
export const GoalSchema = z.enum(GOALS);
export type Goal = z.infer<typeof GoalSchema>;

/**
 * `awaiting_answers`: the reading needs a little more about the person (BE-17) -
 * only for a dream created with `dialogue: true`, so an app that does not know it
 * never sees it.
 */
export const DREAM_STATUSES = ['analyzing', 'awaiting_answers', 'ready', 'failed'] as const;
export const DreamStatusSchema = z.enum(DREAM_STATUSES);
export type DreamStatus = z.infer<typeof DreamStatusSchema>;

/** A generated asset (image, voice-over). */
export const MEDIA_STATUSES = ['pending', 'ready', 'failed'] as const;
export const MediaStatusSchema = z.enum(MEDIA_STATUSES);
export type MediaStatus = z.infer<typeof MediaStatusSchema>;

/** Glyphs the app can draw (iOS `Glyph`). The LLM picks one per symbol; unknown -> sparkle. */
export const GLYPHS = [
  'sparkle',
  'stairs',
  'heart',
  'moon',
  'house',
  'person',
  'water',
  'bird',
  'leaf',
  'eye',
] as const;
export const GlyphSchema = z.enum(GLYPHS);
export type Glyph = z.infer<typeof GlyphSchema>;

/** Library chips. */
export const LIBRARY_CATEGORIES = [
  'popular',
  'love',
  'fear',
  'animals',
  'places',
  'people',
] as const;
export const LibraryCategorySchema = z.enum(LIBRARY_CATEGORIES);
export type LibraryCategory = z.infer<typeof LibraryCategorySchema>;

/** Analysis screen: steps completed, 0..4. */
export const ANALYSIS_STEPS = [
  'Reading your dream',
  'Finding the key symbols',
  'Connecting with how you felt',
  'Writing your interpretation',
] as const;
export const ANALYSIS_STEP_COUNT = ANALYSIS_STEPS.length;

/** What an AI call was for (the API's AiUsage kinds), as the data export lists them. */
export const AiKindSchemaForExport = z.enum([
  'interpret',
  'image',
  'tts',
  'stt',
  'library',
  'eval',
  'web_interpret',
  'kb',
]);
