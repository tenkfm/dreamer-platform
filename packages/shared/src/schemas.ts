import { z } from 'zod';
import {
  DreamStatusSchema,
  EmotionSchema,
  GoalSchema,
  LensSchema,
  LibraryCategorySchema,
  PlanIdSchema,
  RecurrenceSchema,
  SubscriptionStatusSchema,
  SymbolIconSchema,
} from './enums';
import { LIMITS } from './limits';

/*
  Every DTO that crosses the wire. The API validates its LLM output and its
  responses against these; the web app validates what it receives with the same
  schemas, so a drift between the two fails loudly at the boundary.
*/

const isoDate = z.string().datetime({ offset: true });
/** Local wall-clock time, "07:30". */
export const TimeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

// ---------- Account ----------

export const SessionUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().nullable(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const SessionSchema = z.object({
  user: SessionUserSchema,
  /** Active or trialing subscription, as last checked by the API. */
  hasAccess: z.boolean(),
});
export type Session = z.infer<typeof SessionSchema>;

export const ProfileSchema = z.object({
  name: z.string().nullable(),
  email: z.string().email(),
  goal: GoalSchema.nullable(),
  preferredLens: LensSchema,
  reminderOn: z.boolean(),
  reminderTime: TimeOfDaySchema,
  nightMode: z.boolean(),
  timezone: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ProfilePatchSchema = ProfileSchema.omit({ email: true }).partial();
export type ProfilePatch = z.infer<typeof ProfilePatchSchema>;

// ---------- Dreams ----------

export const DreamSymbolSchema = z.object({
  /** Short noun used to spot patterns across dreams ("stairs"). */
  key: z.string().min(1),
  title: z.string().min(1),
  meaning: z.string().min(1),
  icon: SymbolIconSchema,
});
export type DreamSymbol = z.infer<typeof DreamSymbolSchema>;

export const LensReadingSchema = z.object({
  text: z.string().min(1),
  /** Length of the read-aloud audio. */
  audioSeconds: z.number().int().positive(),
});
export type LensReading = z.infer<typeof LensReadingSchema>;

export const InterpretationSchema = z.object({
  lenses: z.object({
    PSYCHOLOGY: LensReadingSchema,
    SPIRITUAL: LensReadingSchema,
    DREAM_BOOK: LensReadingSchema,
  }),
  forYou: z.string().min(1),
  symbols: z.array(DreamSymbolSchema).min(1).max(5),
});
export type Interpretation = z.infer<typeof InterpretationSchema>;

export const DreamSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: isoDate,
  emotions: z.array(EmotionSchema),
  imageUrl: z.string().nullable(),
  /** Keys of the dream's symbols, for pattern insights without loading every interpretation. */
  symbolKeys: z.array(z.string()),
  status: DreamStatusSchema,
});
export type DreamSummary = z.infer<typeof DreamSummarySchema>;

export const DreamSchema = DreamSummarySchema.extend({
  transcript: z.string(),
  recurrence: RecurrenceSchema.nullable(),
  someoneSpecific: z.boolean().nullable(),
  interpretation: InterpretationSchema.nullable(),
  notes: z.string().max(LIMITS.notesMaxLength),
});
export type Dream = z.infer<typeof DreamSchema>;

/** Details are optional: "Skip" on the Details sheet sends none. */
export const DreamDetailsSchema = z.object({
  emotions: z.array(EmotionSchema),
  recurrence: RecurrenceSchema,
  someoneSpecific: z.boolean(),
});
export type DreamDetails = z.infer<typeof DreamDetailsSchema>;

export const DraftInputSchema = z.object({
  transcript: z.string().trim().min(1).max(LIMITS.transcriptMaxLength),
  recordingId: z.string().optional(),
  details: DreamDetailsSchema.nullable(),
});
export type DraftInput = z.infer<typeof DraftInputSchema>;

export const AnalysisStatusSchema = z.object({
  /** Completed steps, 0..ANALYSIS_STEP_COUNT. */
  step: z.number().int().min(0),
  status: DreamStatusSchema,
  dreamId: z.string().nullable(),
});
export type AnalysisStatus = z.infer<typeof AnalysisStatusSchema>;

export const RecordingUploadSchema = z.object({
  recordingId: z.string(),
  transcript: z.string(),
});
export type RecordingUpload = z.infer<typeof RecordingUploadSchema>;

// ---------- Library ----------

export const SymbolTileSchema = z.object({
  id: z.string(),
  title: z.string(),
  meaning: z.string(),
  imageUrl: z.string(),
  categories: z.array(LibraryCategorySchema),
});
export type SymbolTile = z.infer<typeof SymbolTileSchema>;

export const SymbolDetailSchema = SymbolTileSchema.extend({
  description: z.string(),
  /** A reflection prompt shown under the description. */
  question: z.string(),
});
export type SymbolDetail = z.infer<typeof SymbolDetailSchema>;

// ---------- Billing ----------

export const PlanSchema = z.object({
  id: PlanIdSchema,
  title: z.string(),
  priceCents: z.number().int().positive(),
  currency: z.literal('USD'),
  interval: z.enum(['year', 'week']),
  trialDays: z.number().int().min(0),
});
export type Plan = z.infer<typeof PlanSchema>;

export const SubscriptionSchema = z.object({
  plan: PlanIdSchema.nullable(),
  status: SubscriptionStatusSchema,
  currentPeriodEnd: isoDate.nullable(),
  cancelAtPeriodEnd: z.boolean(),
});
export type Subscription = z.infer<typeof SubscriptionSchema>;

export const RedirectSchema = z.object({ url: z.string() });
export type Redirect = z.infer<typeof RedirectSchema>;

// ---------- Insights ----------

export const WeekDaySchema = z.object({
  /** Local calendar date, "2026-09-21". */
  date: z.string(),
  /** One-letter label, "M". */
  letter: z.string().length(1),
  caught: z.boolean(),
  isToday: z.boolean(),
});
export type WeekDay = z.infer<typeof WeekDaySchema>;

export const WeekStripSchema = z.object({
  days: z.array(WeekDaySchema).length(7),
  count: z.number().int().min(0),
});
export type WeekStrip = z.infer<typeof WeekStripSchema>;

export const InsightSchema = z.object({
  symbolKey: z.string(),
  text: z.string(),
});
export type Insight = z.infer<typeof InsightSchema>;

export const EmotionShareSchema = z.object({
  emotion: EmotionSchema,
  /** 0..1, all shares of a month add up to 1. */
  share: z.number().min(0).max(1),
});
export type EmotionShare = z.infer<typeof EmotionShareSchema>;

export const MonthSummarySchema = z.object({
  /** "September" */
  monthName: z.string(),
  dreamCount: z.number().int().min(0),
  /** Nights of the month so far (the ring shows dreamCount / nightsSoFar). */
  nightsSoFar: z.number().int().min(1),
  topSymbol: z.string().nullable(),
  emotions: z.array(EmotionShareSchema),
});
export type MonthSummary = z.infer<typeof MonthSummarySchema>;
