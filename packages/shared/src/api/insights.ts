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

/*
  GET /v1/insights/cards - the cards at the top of Home: one or two, never none.
  `kind` and `action.target` are open strings so a new kind does not break an
  app built before it: an unknown kind renders like any other card (everything
  it shows is in the card), an unknown target shows no button.
*/

/** Kinds sent today (see docs/api.md "Home cards"). */
export const HOME_CARD_KINDS = [
  'pattern',
  'dream_recap',
  'dream_symbol',
  'record_prompt',
  'symbol_of_day',
  'tip',
] as const;
export type HomeCardKind = (typeof HOME_CARD_KINDS)[number];

/** Where a card's button leads. */
export const HOME_CARD_TARGETS = [
  'journal',
  'dream',
  'library_symbol',
  'record',
  'article',
] as const;
export type HomeCardTarget = (typeof HOME_CARD_TARGETS)[number];

export const HomeCardActionSchema = z.object({
  /** "See the pattern" */
  label: z.string(),
  /** journal | dream | library_symbol | record | article */
  target: z.string(),
  /** target "dream": the dream to open. */
  dreamId: z.uuid().nullable(),
  /** target "library_symbol": the symbol to open. */
  slug: z.string().nullable(),
  /** target "article": the page to open in a browser. */
  url: z.string().url().nullable(),
});
export type HomeCardAction = z.infer<typeof HomeCardActionSchema>;

export const HomeCardSchema = z.object({
  /** Stable for the day: "pattern-stairs", "tip-stay-still" - for analytics and "seen". */
  id: z.string(),
  /** pattern | dream_recap | dream_symbol | record_prompt | symbol_of_day | tip */
  kind: z.string(),
  /** "Your morning insight" */
  overline: z.string(),
  /** "The house with endless stairs"; null for a one-line card. */
  title: z.string().nullable(),
  text: z.string(),
  /** A dream image (9:16) or a library tile (16:9); null for a text card. */
  imageUrl: z.string().url().nullable(),
  action: HomeCardActionSchema.nullable(),
});
export type HomeCard = z.infer<typeof HomeCardSchema>;

export const HomeCardsSchema = z.object({
  /** In the order to show them. */
  cards: z.array(HomeCardSchema).min(1).max(2),
});
export type HomeCards = z.infer<typeof HomeCardsSchema>;
