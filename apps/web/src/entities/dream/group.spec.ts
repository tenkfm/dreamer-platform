import { describe, expect, it } from 'vitest';
import type { DreamSummary } from '@dreamer/shared/web';
import { filterDreams, groupByMonth } from './group';

const NOW = new Date(2026, 8, 25);
const dream = (id: string, title: string, date: Date): DreamSummary => ({
  id,
  title,
  createdAt: date.toISOString(),
  emotions: [],
  imageUrl: null,
  symbolKeys: [],
  status: 'READY',
});

describe('groupByMonth', () => {
  it('splits the journal by month, newest group first', () => {
    const groups = groupByMonth(
      [
        dream('a', 'Stairs', new Date(2026, 8, 24)),
        dream('b', 'Lake', new Date(2026, 8, 2)),
        dream('c', 'Dog', new Date(2026, 7, 30)),
      ],
      NOW,
    );
    expect(groups.map((g) => [g.heading, g.dreams.map((d) => d.id)])).toEqual([
      ['This month', ['a', 'b']],
      ['August', ['c']],
    ]);
  });
});

describe('filterDreams', () => {
  it('matches titles case-insensitively', () => {
    const all = [dream('a', 'The house with endless stairs', NOW), dream('b', 'Flying', NOW)];
    expect(filterDreams(all, 'HOUSE').map((d) => d.id)).toEqual(['a']);
    expect(filterDreams(all, ' ')).toHaveLength(2);
  });
});
