import { z } from 'zod';

/**
 * Closed vocabularies both sides agree on. The values match the Prisma enums
 * (docs/04), so a row read from the database is already a valid DTO value.
 * Order matters: it is the order the UI lists them in.
 */

/** Interpretation lens. The user's chosen one is the main reading, the other two are alternatives. */
export const LENSES = ['PSYCHOLOGY', 'SPIRITUAL', 'DREAM_BOOK'] as const;
export const LensSchema = z.enum(LENSES);
export type Lens = z.infer<typeof LensSchema>;

/** Emotions offered on the Details sheet (in the order of the chips there). */
export const EMOTIONS = ['FEAR', 'JOY', 'ANXIETY', 'CALM', 'CONFUSION'] as const;
export const EmotionSchema = z.enum(EMOTIONS);
export type Emotion = z.infer<typeof EmotionSchema>;

/** "Have you had this dream before?" */
export const RECURRENCES = ['NEVER', 'SOMETIMES', 'OFTEN'] as const;
export const RecurrenceSchema = z.enum(RECURRENCES);
export type Recurrence = z.infer<typeof RecurrenceSchema>;

/** Quiz 1 - "What brings you to Dreamer?" */
export const GOALS = ['UNDERSTAND', 'RECURRING', 'SOMEONE', 'REMEMBER'] as const;
export const GoalSchema = z.enum(GOALS);
export type Goal = z.infer<typeof GoalSchema>;

export const PLAN_IDS = ['YEARLY', 'WEEKLY'] as const;
export const PlanIdSchema = z.enum(PLAN_IDS);
export type PlanId = z.infer<typeof PlanIdSchema>;

export const DREAM_STATUSES = ['ANALYZING', 'READY', 'FAILED'] as const;
export const DreamStatusSchema = z.enum(DREAM_STATUSES);
export type DreamStatus = z.infer<typeof DreamStatusSchema>;

/** Stripe subscription states we care about, plus `NONE` for an account that never subscribed. */
export const SUBSCRIPTION_STATUSES = [
  'NONE',
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
] as const;
export const SubscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

/** Glyphs a symbol can be drawn with. The web app owns the artwork; unknown keys fall back to a sparkle. */
export const SYMBOL_ICONS = [
  'stairs',
  'house',
  'person',
  'heart',
  'moon',
  'sparkle',
  'water',
  'wings',
  'door',
  'paw',
  'clock',
] as const;
export const SymbolIconSchema = z.enum(SYMBOL_ICONS);
export type SymbolIcon = z.infer<typeof SymbolIconSchema>;

export const LIBRARY_CATEGORIES = [
  'POPULAR',
  'LOVE',
  'FEAR',
  'ANIMALS',
  'PLACES',
  'PEOPLE',
] as const;
export const LibraryCategorySchema = z.enum(LIBRARY_CATEGORIES);
export type LibraryCategory = z.infer<typeof LibraryCategorySchema>;
