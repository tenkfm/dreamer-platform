/** Part of the day for the greeting: morning 4-12, afternoon 12-18, evening otherwise (docs/03). */
export function partOfDay(date: Date): 'morning' | 'afternoon' | 'evening' {
  const hour = date.getHours();
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

/** "Good morning, Anna" - or just "Good morning" before we know a name. */
export function greeting(date: Date, name: string | null | undefined): string {
  const hello = `Good ${partOfDay(date)}`;
  return name?.trim() ? `${hello}, ${name.trim()}` : hello;
}
