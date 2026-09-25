import { describe, expect, it } from 'vitest';
import { computeMonthSummary, computeMorningInsight, computeWeekStrip } from '../web/insights';
import { addDays, dateKeyIn, mondayOf, startOfDayIn } from './calendar';
import type { Emotion } from './enums';
import {
  canonicalSymbol,
  monthInsight,
  morningInsight,
  weekInsight,
  type InsightDream,
} from './insight-rules';

const at = (iso: string) => new Date(iso);
const dream = (iso: string, symbols: string[] = [], emotions: Emotion[] = []): InsightDream => ({
  createdAt: at(iso),
  symbols,
  emotions,
});

describe('calendar', () => {
  it('knows the day, the Monday and midnight of a zone', () => {
    const late = at('2026-09-20T22:30:00Z'); // Sunday in London... Monday in Tokyo
    expect(dateKeyIn(late, 'Europe/London')).toBe('2026-09-20');
    expect(dateKeyIn(late, 'Asia/Tokyo')).toBe('2026-09-21');
    expect(mondayOf('2026-09-20')).toBe('2026-09-14');
    expect(mondayOf('2026-09-21')).toBe('2026-09-21');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(startOfDayIn('2026-09-21', 'Asia/Tokyo').toISOString()).toBe('2026-09-20T15:00:00.000Z');
    // The day DST starts in New York is 23 hours long: midnight is still UTC-5.
    expect(startOfDayIn('2026-03-08', 'America/New_York').toISOString()).toBe(
      '2026-03-08T05:00:00.000Z',
    );
  });
});

describe('insight rules', () => {
  const now = at('2026-09-24T09:00:00Z'); // Thursday
  const dreams = [
    dream('2026-09-24T06:00:00Z', ['stairs', 'house'], ['anxiety']),
    dream('2026-09-22T06:00:00Z', ['Staircase', 'lake'], ['joy', 'anxiety']),
    dream('2026-09-21T06:00:00Z', ['lake'], ['calm']),
    dream('2026-09-10T06:00:00Z', ['exam'], ['fear']),
    dream('2026-08-30T06:00:00Z', ['stairs'], ['fear']),
  ];

  it('the week strip, in the user’s zone', () => {
    const week = weekInsight(dreams, now, 'UTC');
    expect(week.count).toBe(3);
    expect(week.days.map((d) => d.letter).join('')).toBe('MTWTFSS');
    expect(week.days.filter((d) => d.caught).map((d) => d.date)).toEqual([
      '2026-09-21',
      '2026-09-22',
      '2026-09-24',
    ]);
    expect(week.days.find((d) => d.isToday)?.date).toBe('2026-09-24');
    // In Honolulu (UTC-10) Monday 06:00 UTC is still Sunday - last week.
    expect(weekInsight(dreams, now, 'Pacific/Honolulu').count).toBe(2);
  });

  it('the morning insight: a symbol twice in the week, aliases counted as one, ties to the newest', () => {
    expect(morningInsight(dreams, now, 'UTC')).toEqual({
      symbol: 'stairs',
      count: 2,
      text: 'Stairs appeared in 2 of your dreams this week.',
    });
    expect(morningInsight(dreams.slice(3), now, 'UTC')).toBeNull();
  });

  it('the month summary', () => {
    const month = monthInsight(dreams, '2026-09', now, 'UTC');
    expect(month).toMatchObject({
      month: '2026-09',
      monthName: 'September',
      dreamCount: 4,
      nightsSoFar: 24,
      // A tie: the symbol seen most recently wins.
      topSymbol: 'stairs',
      recurringSymbols: [
        { keyword: 'stairs', count: 2 },
        { keyword: 'lake', count: 2 },
      ],
    });
    expect(month.emotions[0]).toEqual({ emotion: 'anxiety', share: 2 / 5 });
    expect(monthInsight(dreams, '2026-08', now, 'UTC')).toMatchObject({
      dreamCount: 1,
      nightsSoFar: 31,
    });
  });

  it('canonical symbols', () => {
    expect(canonicalSymbol(' Staircase ')).toBe('stairs');
    expect(canonicalSymbol('Tooth')).toBe('teeth');
    expect(canonicalSymbol('lanterns')).toBe('lanterns');
  });

  it('agrees with the web demo’s rules on the same journal', () => {
    // The web computes in the local zone of the process; give the API rules that same zone.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const localNow = new Date(2026, 8, 24, 9);
    const journal = [
      dream(new Date(2026, 8, 24, 6).toISOString(), ['stairs'], ['anxiety']),
      dream(new Date(2026, 8, 22, 23).toISOString(), ['stairs', 'lake'], ['joy']),
      dream(new Date(2026, 8, 21, 0, 30).toISOString(), ['lake'], ['calm', 'joy']),
      dream(new Date(2026, 8, 2, 6).toISOString(), ['exam'], ['fear']),
    ];
    // The web view model names emotions in upper case (FEAR); the API contract in lower case.
    const web = journal.map((d) => ({
      createdAt: d.createdAt.toISOString(),
      symbolKeys: [...d.symbols],
      emotions: d.emotions.map((e) => e.toUpperCase()),
    }));
    const apiWeek = weekInsight(journal, localNow, zone);
    const webWeek = computeWeekStrip(web, localNow);
    expect(apiWeek).toEqual(webWeek);
    expect(morningInsight(journal, localNow, zone)?.text).toBe(
      computeMorningInsight(web, localNow)?.text,
    );
    const webMonth = computeMonthSummary(
      web as Parameters<typeof computeMonthSummary>[0],
      localNow,
    );
    const apiMonth = monthInsight(journal, '2026-09', localNow, zone);
    expect({
      monthName: apiMonth.monthName,
      dreamCount: apiMonth.dreamCount,
      nightsSoFar: apiMonth.nightsSoFar,
      topSymbol: apiMonth.topSymbol,
      emotions: apiMonth.emotions.map((e) => ({ ...e, emotion: e.emotion.toUpperCase() })),
    }).toEqual(webMonth);
  });
});
