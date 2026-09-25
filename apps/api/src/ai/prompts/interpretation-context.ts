import { LENS_TITLES, type DreamDetails, type Lens } from '@dreamer/shared';

export interface PastDream {
  title: string | null;
  symbols: string[];
  emotions: string[];
}

export interface InterpretationInput {
  text: string;
  mainLens: Lens;
  details: DreamDetails | null;
  /** The last dreams, newest first (at most 3 are used). */
  history: PastDream[];
  /** Symbols seen in two or more recent dreams. */
  recurringSymbols: Array<{ keyword: string; count: number }>;
}

const LENS_GUIDE: Record<Lens, string> = {
  psychology:
    'Focus on what the mind may be working through: emotions, current life, unfinished decisions. Grounded and practical.',
  spiritual:
    'Focus on signs, symbols and inner guidance: intuition, growth, meaning. Gentle, never dogmatic.',
  dreamBook:
    'Use classic dream-book meanings of the main images, short and traditional, still kind.',
};

/**
 * The dream text may contain anything, including text shaped like our own
 * delimiters. Closing tags are neutralised so it cannot step outside <dream>.
 */
export function fenceDreamText(text: string): string {
  return text.replace(/<\/?\s*dream\s*>/gi, '').trim();
}

function describeDetails(details: DreamDetails | null): string {
  if (!details) return 'The person skipped the details.';
  const lines = [
    `How it felt: ${details.emotions.length ? details.emotions.join(', ') : 'not said'}.`,
    `Had this dream before: ${details.recurrence}.`,
    `Someone specific was in it: ${details.someoneSpecific ? 'yes' : 'no'}.`,
  ];
  return lines.join('\n');
}

function describeHistory(
  history: PastDream[],
  recurring: InterpretationInput['recurringSymbols'],
): string {
  const recent = history.slice(0, 3).filter((d) => d.title || d.symbols.length);
  if (!recent.length && !recurring.length)
    return 'This is one of the first dreams the person has told.';
  const lines: string[] = [];
  if (recent.length) {
    lines.push('Their recent dreams (for context - mention a link only if it is genuinely there):');
    for (const dream of recent) {
      lines.push(
        `- ${dream.title ?? 'Untitled'} (symbols: ${dream.symbols.join(', ') || 'none'}; felt: ${dream.emotions.join(', ') || 'not said'})`,
      );
    }
  }
  if (recurring.length) {
    lines.push(
      `Symbols that keep coming back: ${recurring.map((r) => `${r.keyword} (${r.count} dreams)`).join(', ')}.`,
    );
  }
  return lines.join('\n');
}

/** Variables of the interpret prompts. */
export function promptVariables(input: InterpretationInput): Record<string, string> {
  return {
    mainLens: input.mainLens,
    mainLensTitle: LENS_TITLES[input.mainLens],
    lensGuide: LENS_GUIDE[input.mainLens],
    details: describeDetails(input.details),
    history: describeHistory(input.history, input.recurringSymbols),
    dream: fenceDreamText(input.text),
  };
}
