import { addDays, dateKeyIn, daysInMonth, mondayOf } from './calendar';
import { EMOTIONS, type Emotion } from './enums';
import type { EmotionShare, MonthInsight, MorningInsight, WeekInsight } from './insights';

/*
  The insights of Home and Journal, computed by the API in the user's time
  zone. The same rules as the web's demo (`@dreamer/shared/web` insights) -
  a test keeps the two in agreement.
*/

export interface InsightDream {
  createdAt: Date;
  emotions: readonly Emotion[];
  /** Symbol keywords of the dream. */
  symbols: readonly string[];
}

const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/** A symbol worth pointing out: seen in at least this many dreams of the week. */
export const INSIGHT_MIN_REPEATS = 2;

/**
 * One name per symbol, so "staircase" and "stairs" count as one pattern.
 * The prompt already asks for a normalized noun; this catches what slips.
 */
const ALIASES: Record<string, string> = {
  stair: 'stairs',
  staircase: 'stairs',
  stairway: 'stairs',
  steps: 'stairs',
  tooth: 'teeth',
  fly: 'flying',
  flight: 'flying',
  chased: 'chase',
  chasing: 'chase',
  ocean: 'sea',
  home: 'house',
  exams: 'exam',
  test: 'exam',
};

export function canonicalSymbol(keyword: string): string {
  const word = keyword.toLowerCase().trim().replace(/\s+/g, ' ');
  return ALIASES[word] ?? word;
}

function newestFirst<T extends InsightDream>(dreams: readonly T[]): T[] {
  return [...dreams].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** By number of dreams, most first; ties go to the one seen most recently. */
export function rankSymbols(
  dreams: readonly InsightDream[],
): Array<{ keyword: string; count: number }> {
  const counts = new Map<string, number>();
  for (const dream of newestFirst(dreams))
    for (const keyword of new Set(dream.symbols.map(canonicalSymbol)))
      counts.set(keyword, (counts.get(keyword) ?? 0) + 1);
  return [...counts]
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count);
}

export function emotionShares(dreams: readonly InsightDream[]): EmotionShare[] {
  const counts = new Map<Emotion, number>();
  for (const dream of dreams)
    for (const emotion of new Set(dream.emotions))
      counts.set(emotion, (counts.get(emotion) ?? 0) + 1);
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];
  return EMOTIONS.filter((e) => counts.has(e))
    .map((emotion) => ({ emotion, share: (counts.get(emotion) ?? 0) / total }))
    .sort((a, b) => b.share - a.share);
}

/** The Monday..Sunday keys of the week `now` falls in. */
export function weekKeys(now: Date, timeZone: string): string[] {
  const monday = mondayOf(dateKeyIn(now, timeZone));
  return WEEK_LETTERS.map((_, i) => addDays(monday, i));
}

function inWeek(dreams: readonly InsightDream[], now: Date, timeZone: string) {
  const keys = new Set(weekKeys(now, timeZone));
  return dreams.filter((d) => keys.has(dateKeyIn(d.createdAt, timeZone)));
}

export function weekInsight(
  dreams: readonly InsightDream[],
  now: Date,
  timeZone: string,
): WeekInsight {
  const thisWeek = inWeek(dreams, now, timeZone);
  const caught = new Set(thisWeek.map((d) => dateKeyIn(d.createdAt, timeZone)));
  const today = dateKeyIn(now, timeZone);
  return {
    days: weekKeys(now, timeZone).map((date, i) => ({
      date,
      letter: WEEK_LETTERS[i]!,
      caught: caught.has(date),
      isToday: date === today,
    })),
    count: thisWeek.length,
  };
}

export function morningInsight(
  dreams: readonly InsightDream[],
  now: Date,
  timeZone: string,
): MorningInsight {
  const [top] = rankSymbols(inWeek(dreams, now, timeZone));
  if (!top || top.count < INSIGHT_MIN_REPEATS) return null;
  const name = top.keyword.charAt(0).toUpperCase() + top.keyword.slice(1);
  return {
    symbol: top.keyword,
    count: top.count,
    text: `${name} appeared in ${top.count} of your dreams this week.`,
  };
}

/** `month` "2026-09"; `now` decides how many nights of it have passed. */
export function monthInsight(
  dreams: readonly InsightDream[],
  month: string,
  now: Date,
  timeZone: string,
): MonthInsight {
  const inMonth = dreams.filter((d) => dateKeyIn(d.createdAt, timeZone).startsWith(`${month}-`));
  const today = dateKeyIn(now, timeZone);
  const nightsSoFar = today.startsWith(`${month}-`) ? Number(today.slice(8)) : daysInMonth(month);
  const ranked = rankSymbols(inMonth);
  const [y, m] = month.split('-').map(Number) as [number, number];
  return {
    month,
    monthName: new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-US', {
      month: 'long',
      timeZone: 'UTC',
    }),
    dreamCount: inMonth.length,
    nightsSoFar,
    topSymbol: ranked[0]?.keyword ?? null,
    emotions: emotionShares(inMonth),
    recurringSymbols: ranked.filter((s) => s.count >= 2),
  };
}
