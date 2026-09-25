import { EMOTIONS, type Emotion } from './enums';
import type { DreamSummary, EmotionShare, Insight, MonthSummary, WeekStrip } from './schemas';

/*
  Patterns computed from the journal: the week strip and the morning insight on
  Today, the month summary on Journal. The API computes them for real accounts
  and the mock gateway for the demo - from these same functions, so both agree.

  Everything works in the local calendar of whoever runs it: the browser in mock
  mode, the user's timezone on the API.
*/

type Datable = Pick<DreamSummary, 'createdAt'>;
type Patterned = Pick<DreamSummary, 'createdAt' | 'symbolKeys'>;

const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-09-25" in local time. */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Local midnight of the Monday of `date`'s week. */
export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const sinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - sinceMonday);
  return start;
}

function inCurrentWeek<T extends Datable>(dreams: readonly T[], now: Date): T[] {
  const from = startOfWeek(now).getTime();
  const to = from + 7 * DAY_MS;
  return dreams.filter((dream) => {
    const at = new Date(dream.createdAt).getTime();
    return at >= from && at < to;
  });
}

function inCurrentMonth<T extends Datable>(dreams: readonly T[], now: Date): T[] {
  return dreams.filter((dream) => {
    const at = new Date(dream.createdAt);
    return at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth();
  });
}

function newestFirst<T extends Datable>(dreams: readonly T[]): T[] {
  return [...dreams].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Symbol keys by how many dreams they appear in, most frequent first. Ties go
 * to the symbol seen most recently, so the answer is stable and feels current.
 */
function rankSymbols(dreams: readonly Patterned[]): Array<{ key: string; count: number }> {
  const counts = new Map<string, number>();
  for (const dream of newestFirst(dreams)) {
    for (const key of new Set(dream.symbolKeys)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  // Map keeps insertion order (= recency), and sort is stable.
  return [...counts].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}

/** Monday..Sunday of the current week, with the days a dream was caught on. */
export function computeWeekStrip(dreams: readonly Datable[], now: Date): WeekStrip {
  const thisWeek = inCurrentWeek(dreams, now);
  const caughtDays = new Set(thisWeek.map((dream) => localDateKey(new Date(dream.createdAt))));
  const monday = startOfWeek(now);
  const today = localDateKey(now);

  const days = WEEK_LETTERS.map((letter, i) => {
    const date = localDateKey(
      new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i),
    );
    return { date, letter, caught: caughtDays.has(date), isToday: date === today };
  });
  return { days, count: thisWeek.length };
}

/** A symbol worth pointing out: seen in at least this many dreams of the week. */
export const INSIGHT_MIN_REPEATS = 2;

export function computeMorningInsight(dreams: readonly Patterned[], now: Date): Insight | null {
  const [top] = rankSymbols(inCurrentWeek(dreams, now));
  if (!top || top.count < INSIGHT_MIN_REPEATS) return null;
  const name = top.key.charAt(0).toUpperCase() + top.key.slice(1);
  return { symbolKey: top.key, text: `${name} appeared in ${top.count} of your dreams this week.` };
}

/** Emotion shares of the month, largest first; emotions that never came up are left out. */
export function emotionShares(
  dreams: ReadonlyArray<Pick<DreamSummary, 'emotions'>>,
): EmotionShare[] {
  const counts = new Map<Emotion, number>();
  for (const dream of dreams) {
    for (const emotion of new Set(dream.emotions))
      counts.set(emotion, (counts.get(emotion) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];
  return EMOTIONS.filter((emotion) => counts.has(emotion))
    .map((emotion) => ({ emotion, share: (counts.get(emotion) ?? 0) / total }))
    .sort((a, b) => b.share - a.share);
}

export function computeMonthSummary(
  dreams: ReadonlyArray<Patterned & Pick<DreamSummary, 'emotions'>>,
  now: Date,
): MonthSummary {
  const month = inCurrentMonth(dreams, now);
  return {
    monthName: now.toLocaleString('en-US', { month: 'long' }),
    dreamCount: month.length,
    nightsSoFar: now.getDate(),
    topSymbol: rankSymbols(month)[0]?.key ?? null,
    emotions: emotionShares(month),
  };
}
