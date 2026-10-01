/** Reading time at an unhurried 220 words a minute, at least one minute. */
export function readingMinutes(markdown: string): number {
  const words = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

interface Related {
  id: string;
  data: { category: string; published: Date };
}

/**
 * Further reading for an article: the same section first, newest first, then
 * the rest - so every article links to a few others and none is an orphan.
 */
export function relatedTo<T extends Related>(article: T, all: T[], count = 3): T[] {
  const others = all.filter((a) => a.id !== article.id);
  const byDate = (a: T, b: T) => b.data.published.getTime() - a.data.published.getTime();
  const same = others.filter((a) => a.data.category === article.data.category).sort(byDate);
  const rest = others.filter((a) => a.data.category !== article.data.category).sort(byDate);
  return [...same, ...rest].slice(0, count);
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}
