/*
  "A day" for a person is their calendar day, not UTC's: a limit that resets
  at 3 am in the middle of someone's evening journaling reads as a bug.
*/

function partsIn(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return parts;
}

/** Milliseconds the zone is ahead of UTC at that instant. */
function offsetMs(date: Date, timeZone: string): number {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export interface LocalDay {
  /** "2026-05-12" in the person's zone. */
  day: string;
  /** The next local midnight, as an instant. */
  resetAt: Date;
}

export function localDay(now: Date, timeZone: string): LocalDay {
  const p = partsIn(now, timeZone);
  const day = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  const midnightAsUtc = Date.UTC(p.year, p.month - 1, p.day + 1);
  // Twice, because the offset at midnight can differ from now's (DST night).
  let resetAt = midnightAsUtc - offsetMs(new Date(midnightAsUtc), timeZone);
  resetAt = midnightAsUtc - offsetMs(new Date(resetAt), timeZone);
  return { day, resetAt: new Date(resetAt) };
}
