import { describe, expect, it } from 'vitest';
import { localDay } from './local-day';

describe('localDay', () => {
  it('is the calendar day of the zone, resetting at its midnight', () => {
    const now = new Date('2026-05-12T22:30:00Z');
    expect(localDay(now, 'UTC')).toEqual({
      day: '2026-05-12',
      resetAt: new Date('2026-05-13T00:00:00Z'),
    });
    // Warsaw is already on the 13th (UTC+2 in summer).
    expect(localDay(now, 'Europe/Warsaw')).toEqual({
      day: '2026-05-13',
      resetAt: new Date('2026-05-13T22:00:00Z'),
    });
    // Los Angeles is still on the 12th (UTC-7).
    expect(localDay(now, 'America/Los_Angeles')).toEqual({
      day: '2026-05-12',
      resetAt: new Date('2026-05-13T07:00:00Z'),
    });
  });

  it('handles a day that changes its offset (DST starts at night)', () => {
    // New York springs forward on 2026-03-08; the next midnight is already UTC-4.
    const { day, resetAt } = localDay(new Date('2026-03-08T12:00:00Z'), 'America/New_York');
    expect(day).toBe('2026-03-08');
    expect(resetAt).toEqual(new Date('2026-03-09T04:00:00Z'));
  });
});
