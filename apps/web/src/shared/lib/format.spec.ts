import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatMoment,
  formatMonthHeading,
  formatRelativeDay,
  formatTimeOfDay,
} from './format';

// Friday, 25 September 2026.
const NOW = new Date(2026, 8, 25, 8, 0);

describe('formatRelativeDay', () => {
  it('matches the journal wording of the design', () => {
    expect(formatRelativeDay(new Date(2026, 8, 25, 6), NOW)).toBe('Today');
    expect(formatRelativeDay(new Date(2026, 8, 24, 7, 12), NOW)).toBe('Yesterday');
    expect(formatRelativeDay(new Date(2026, 8, 22), NOW)).toBe('Tuesday');
    expect(formatRelativeDay(new Date(2026, 8, 21), NOW)).toBe('Monday');
    expect(formatRelativeDay(new Date(2026, 8, 17), NOW)).toBe('Sep 17');
    expect(formatRelativeDay(new Date(2025, 11, 31), NOW)).toBe('Dec 31, 2025');
  });

  it('adds the time for the interpretation header', () => {
    expect(formatMoment(new Date(2026, 8, 24, 7, 12), NOW)).toBe('Yesterday · 7:12 AM');
  });
});

describe('small formats', () => {
  it('formats durations and stored times', () => {
    expect(formatDuration(72)).toBe('1:12');
    expect(formatDuration(8.9)).toBe('0:08');
    expect(formatDuration(-3)).toBe('0:00');
    expect(formatTimeOfDay('07:30')).toBe('7:30 AM');
    expect(formatTimeOfDay('21:05')).toBe('9:05 PM');
  });

  it('names journal month groups', () => {
    expect(formatMonthHeading(new Date(2026, 8, 2), NOW)).toBe('This month');
    expect(formatMonthHeading(new Date(2026, 7, 30), NOW)).toBe('August');
    expect(formatMonthHeading(new Date(2025, 7, 30), NOW)).toBe('August 2025');
  });
});
