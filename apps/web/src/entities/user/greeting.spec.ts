import { describe, expect, it } from 'vitest';
import { greeting, partOfDay } from './greeting';

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(partOfDay(new Date(2026, 8, 25, 3, 59))).toBe('evening');
    expect(partOfDay(new Date(2026, 8, 25, 4))).toBe('morning');
    expect(partOfDay(new Date(2026, 8, 25, 12))).toBe('afternoon');
    expect(partOfDay(new Date(2026, 8, 25, 18))).toBe('evening');
  });

  it('adds the name when there is one', () => {
    expect(greeting(new Date(2026, 8, 25, 8), 'Anna')).toBe('Good morning, Anna');
    expect(greeting(new Date(2026, 8, 25, 8), '  ')).toBe('Good morning');
    expect(greeting(new Date(2026, 8, 25, 20), null)).toBe('Good evening');
  });
});
