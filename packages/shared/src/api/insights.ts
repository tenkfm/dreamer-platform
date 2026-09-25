import { z } from 'zod';
import { EmotionSchema } from './enums';

/** GET /v1/insights/week - the strip on Home (Monday..Sunday, user's time zone). */
export const WeekInsightSchema = z.object({
  days: z
    .array(
      z.object({
        date: z.iso.date(),
        /** "M", "T", ... */
        letter: z.string().length(1),
        caught: z.boolean(),
        isToday: z.boolean(),
      }),
    )
    .length(7),
  /** "3 dreams caught this week" */
  count: z.number().int().min(0),
});
export type WeekInsight = z.infer<typeof WeekInsightSchema>;

/** GET /v1/insights/morning - null when there is no pattern worth pointing out. */
export const MorningInsightSchema = z
  .object({
    /** "stairs" */
    symbol: z.string(),
    count: z.number().int().min(2),
    /** "Stairs appeared in 3 of your dreams this week." */
    text: z.string(),
  })
  .nullable();
export type MorningInsight = z.infer<typeof MorningInsightSchema>;

export const EmotionShareSchema = z.object({
  emotion: EmotionSchema,
  share: z.number().min(0).max(1),
});
export type EmotionShare = z.infer<typeof EmotionShareSchema>;

/** GET /v1/insights/month?month=2026-09 - the Journal summary card. */
export const MonthInsightSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  /** "September" */
  monthName: z.string(),
  dreamCount: z.number().int().min(0),
  /** Nights of the month so far - the ring shows dreamCount / nightsSoFar. */
  nightsSoFar: z.number().int().min(1),
  /** "stairs" - "Most frequent symbol: stairs" */
  topSymbol: z.string().nullable(),
  emotions: z.array(EmotionShareSchema),
  /** Symbols seen in two or more dreams this month, most frequent first. */
  recurringSymbols: z.array(z.object({ keyword: z.string(), count: z.number().int().min(2) })),
});
export type MonthInsight = z.infer<typeof MonthInsightSchema>;

export const MonthQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});
export type MonthQuery = z.infer<typeof MonthQuerySchema>;
