/*
  Calendar arithmetic in a given IANA time zone, on "YYYY-MM-DD" keys: the
  week and month of a user are theirs, whatever zone the server runs in.
*/

function parts(date: Date, timeZone: string) {
  const out = Object.fromEntries(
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
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** "2026-09-25": the calendar day of `date` in the zone. */
export function dateKeyIn(date: Date, timeZone: string): string {
  const p = parts(date, timeZone);
  return key(p.year, p.month, p.day);
}

/** The key `days` later (negative: earlier). */
export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, m - 1, d + days));
  return key(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate());
}

/** The Monday of the key's week. */
export function mondayOf(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(dateKey, -((weekday + 6) % 7));
}

/** The instant the day `dateKey` starts in the zone (DST-safe). */
export function startOfDayIn(dateKey: string, timeZone: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  const asUtc = Date.UTC(y, m - 1, d);
  const offset = (at: number) => {
    const p = parts(new Date(at), timeZone);
    return (
      Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) -
      Math.floor(at / 1000) * 1000
    );
  };
  let at = asUtc - offset(asUtc);
  at = asUtc - offset(at);
  return new Date(at);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The hour (0-23) of `date` on the zone's clock. */
export function hourIn(date: Date, timeZone: string): number {
  return parts(date, timeZone).hour;
}
