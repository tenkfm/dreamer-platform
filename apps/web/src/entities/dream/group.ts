import type { DreamSummary } from '@dreamer/shared/web';
import { formatMonthHeading } from '@/shared/lib/format';

export interface DreamGroup {
  key: string;
  heading: string;
  dreams: DreamSummary[];
}

/** Journal sections by calendar month ("This month", "August", ...), keeping the given order. */
export function groupByMonth(
  dreams: readonly DreamSummary[],
  now: Date = new Date(),
): DreamGroup[] {
  const groups = new Map<string, DreamGroup>();
  for (const dream of dreams) {
    const date = new Date(dream.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, heading: formatMonthHeading(date, now), dreams: [] };
      groups.set(key, group);
    }
    group.dreams.push(dream);
  }
  return [...groups.values()];
}

/** Case-insensitive match on the title (Journal search). */
export function filterDreams(dreams: readonly DreamSummary[], query: string): DreamSummary[] {
  const q = query.trim().toLowerCase();
  return q ? dreams.filter((d) => d.title.toLowerCase().includes(q)) : [...dreams];
}
