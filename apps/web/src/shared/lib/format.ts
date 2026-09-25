/*
  Display formatting. Everything is en-US: the copy is final English copy, so
  dates and times follow it rather than the browser's locale.
*/

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Whole calendar days between two moments, in local time (DST-safe). */
export function calendarDaysBetween(earlier: Date, later: Date): number {
  return Math.round((startOfDay(later) - startOfDay(earlier)) / DAY_MS);
}

/** "Today", "Yesterday", "Tuesday" within the last week, then "Sep 17". */
export function formatRelativeDay(date: Date, now: Date = new Date()): string {
  const days = calendarDaysBetween(date, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** "7:12 AM" */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** "Yesterday · 7:12 AM" */
export function formatMoment(date: Date, now: Date = new Date()): string {
  return `${formatRelativeDay(date, now)} · ${formatClock(date)}`;
}

/** Stored "07:30" -> "7:30 AM". */
export function formatTimeOfDay(value: string): string {
  const [h = 0, m = 0] = value.split(':').map(Number);
  return formatClock(new Date(2000, 0, 1, h, m));
}

/** Seconds -> "1:12". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "This month", or "August" / "August 2025" for older groups in the journal. */
export function formatMonthHeading(date: Date, now: Date = new Date()): string {
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) {
    return 'This month';
  }
  return date.toLocaleDateString('en-US', {
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}
