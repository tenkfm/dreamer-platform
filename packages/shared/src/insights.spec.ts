import { describe, expect, it } from 'vitest';
import {
  computeMonthSummary,
  computeMorningInsight,
  computeWeekStrip,
  emotionShares,
  localDateKey,
  startOfWeek,
} from './insights';

// Friday, 25 September 2026, 08:00 local time.
const NOW = new Date(2026, 8, 25, 8, 0);
const at = (month: number, day: number, hour = 7) => new Date(2026, month, day, hour).toISOString();

describe('calendar helpers', () => {
  it('formats a local date key', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('finds the Monday of the week, including on a Sunday', () => {
    expect(localDateKey(startOfWeek(NOW))).toBe('2026-09-21');
    expect(localDateKey(startOfWeek(new Date(2026, 8, 27, 23)))).toBe('2026-09-21');
    expect(localDateKey(startOfWeek(new Date(2026, 8, 21, 0, 1)))).toBe('2026-09-21');
  });
});

describe('computeWeekStrip', () => {
  it('marks the days of this week a dream was caught on', () => {
    const strip = computeWeekStrip(
      [
        { createdAt: at(8, 21) },
        { createdAt: at(8, 22) },
        { createdAt: at(8, 22, 23) },
        { createdAt: at(8, 20) }, // last Sunday - previous week
      ],
      NOW,
    );
    expect(strip.days.map((d) => d.letter).join('')).toBe('MTWTFSS');
    expect(strip.days.map((d) => d.caught)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(strip.days.find((d) => d.isToday)?.date).toBe('2026-09-25');
    expect(strip.count).toBe(3);
  });
});

describe('computeMorningInsight', () => {
  it('names the symbol repeated most this week', () => {
    const insight = computeMorningInsight(
      [
        { createdAt: at(8, 24), symbolKeys: ['stairs', 'house'] },
        { createdAt: at(8, 22), symbolKeys: ['stairs', 'lake'] },
        { createdAt: at(8, 21), symbolKeys: ['stairs', 'house'] },
        { createdAt: at(8, 15), symbolKeys: ['house', 'market'] },
      ],
      NOW,
    );
    expect(insight).toEqual({
      symbolKey: 'stairs',
      text: 'Stairs appeared in 3 of your dreams this week.',
    });
  });

  it('counts a symbol once per dream and needs a real repeat', () => {
    expect(
      computeMorningInsight(
        [
          { createdAt: at(8, 24), symbolKeys: ['water', 'water'] },
          { createdAt: at(8, 23), symbolKeys: ['stairs'] },
        ],
        NOW,
      ),
    ).toBeNull();
  });

  it('breaks ties toward the most recent symbol', () => {
    const insight = computeMorningInsight(
      [
        { createdAt: at(8, 21), symbolKeys: ['stairs'] },
        { createdAt: at(8, 22), symbolKeys: ['stairs'] },
        { createdAt: at(8, 23), symbolKeys: ['water'] },
        { createdAt: at(8, 24), symbolKeys: ['water'] },
      ],
      NOW,
    );
    expect(insight?.symbolKey).toBe('water');
  });
});

describe('emotionShares', () => {
  it('returns shares that add up to one, largest first', () => {
    const shares = emotionShares([
      { emotions: ['ANXIETY', 'CONFUSION'] },
      { emotions: ['ANXIETY'] },
      { emotions: ['CALM'] },
      { emotions: [] },
    ]);
    expect(shares.map((s) => s.emotion)).toEqual(['ANXIETY', 'CALM', 'CONFUSION']);
    expect(shares.reduce((sum, s) => sum + s.share, 0)).toBeCloseTo(1);
    expect(shares[0]?.share).toBeCloseTo(0.5);
  });

  it('is empty when no emotions were given', () => {
    expect(emotionShares([{ emotions: [] }])).toEqual([]);
  });
});

describe('computeMonthSummary', () => {
  it('summarises only the current month', () => {
    const summary = computeMonthSummary(
      [
        { createdAt: at(8, 24), symbolKeys: ['stairs'], emotions: ['ANXIETY'] },
        { createdAt: at(8, 2), symbolKeys: ['stairs', 'dog'], emotions: ['CALM'] },
        { createdAt: at(7, 30), symbolKeys: ['dog'], emotions: ['FEAR'] },
      ],
      NOW,
    );
    expect(summary).toMatchObject({
      monthName: 'September',
      dreamCount: 2,
      nightsSoFar: 25,
      topSymbol: 'stairs',
    });
    expect(summary.emotions.map((e) => e.emotion)).toEqual(['ANXIETY', 'CALM']);
  });

  it('has no top symbol for an empty month', () => {
    expect(computeMonthSummary([], NOW)).toMatchObject({
      dreamCount: 0,
      topSymbol: null,
      emotions: [],
    });
  });
});
