import { z } from 'zod';
import { wordCount } from './common';
import { GlyphSchema, LENSES, type Lens } from './enums';

/*
  The interpretation, in two forms:

  - InterpretationContentSchema - what the LLM must return. The API validates
    the model's output against it; a failure is retried once, then the dream is
    marked failed. The same schema is handed to the model as the tool/JSON schema.
  - InterpretationSchema - the stored/served result: content plus provenance.

  Length rules (docs/00): each lens 60-90 words, 3 symbols (meaning 2-6 words),
  "For you" 25-40 words ending with a question. The schema enforces generous
  hard bounds - a 58-word lens is a good answer, not a failure worth a retry -
  and `interpretationQuality` reports the exact targets for the eval.
*/

export const INTERPRETATION_SCHEMA_VERSION = 1;

export const LENGTH_TARGETS = {
  lensWords: { min: 60, max: 90 },
  forYouWords: { min: 25, max: 40 },
  symbolMeaningWords: { min: 2, max: 6 },
  symbols: 3,
} as const;

const words = (min: number, max: number, what: string) =>
  z
    .string()
    .trim()
    .superRefine((text, ctx) => {
      const n = wordCount(text);
      // The count, never the text: these messages reach logs when a model misses.
      if (n < min || n > max)
        ctx.addIssue({ code: 'custom', message: `${what} must be ${min}-${max} words (got ${n})` });
    });

export const InterpretationSymbolSchema = z.object({
  /** "Staircase down" */
  name: z.string().trim().min(1).max(60),
  /** "Progress you can't see yet" */
  meaning: words(1, 10, 'meaning'),
  icon: GlyphSchema.catch('sparkle'),
  /** Normalized noun for patterns across dreams ("stairs"). */
  keyword: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .transform((k) => k.toLowerCase()),
});
export type InterpretationSymbol = z.infer<typeof InterpretationSymbolSchema>;

const lensText = words(35, 140, 'lens text');

export const LensTextsSchema = z.object({
  psychology: lensText,
  spiritual: lensText,
  dreamBook: lensText,
});
export type LensTexts = z.infer<typeof LensTextsSchema>;

export const InterpretationContentSchema = z.object({
  /** Short title of the dream, "The house with endless stairs". */
  title: z.string().trim().min(3).max(80),
  lenses: LensTextsSchema,
  symbols: z.array(InterpretationSymbolSchema).length(LENGTH_TARGETS.symbols),
  forYou: words(12, 60, 'forYou'),
  /** Visual prompt for the dream image (house style is added by the image job). */
  imagePrompt: z.string().trim().min(10).max(800),
  /** Crisis content (self-harm, abuse, acute distress): the app shows the support screen. */
  safetyFlag: z.boolean(),
});
export type InterpretationContent = z.infer<typeof InterpretationContentSchema>;

export const InterpretationSchema = InterpretationContentSchema.extend({
  schemaVersion: z.literal(INTERPRETATION_SCHEMA_VERSION),
  promptVersion: z.string(),
  model: z.string(),
  provider: z.string(),
});
export type Interpretation = z.infer<typeof InterpretationSchema>;

export interface QualityReport {
  ok: boolean;
  issues: string[];
}

/** Checks the exact product targets (used by the eval and logged as a quality signal). */
export function interpretationQuality(content: InterpretationContent): QualityReport {
  const issues: string[] = [];
  const { lensWords, forYouWords, symbolMeaningWords } = LENGTH_TARGETS;
  for (const lens of LENSES) {
    const n = wordCount(content.lenses[lens]);
    if (n < lensWords.min || n > lensWords.max) issues.push(`${lens}: ${n} words`);
  }
  const forYou = wordCount(content.forYou);
  if (forYou < forYouWords.min || forYou > forYouWords.max) issues.push(`forYou: ${forYou} words`);
  if (!content.forYou.trim().endsWith('?')) issues.push('forYou: does not end with a question');
  content.symbols.forEach((symbol, i) => {
    const n = wordCount(symbol.meaning);
    if (n < symbolMeaningWords.min || n > symbolMeaningWords.max)
      issues.push(`symbol ${i + 1} meaning: ${n} words`);
  });
  return { ok: issues.length === 0, issues };
}

/** The two lenses shown under "Other perspectives", in catalogue order. */
export function alternativeLenses(main: Lens): Lens[] {
  return LENSES.filter((lens) => lens !== main);
}
