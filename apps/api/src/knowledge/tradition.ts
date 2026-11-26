import { KB_DREAM_BOOK_SOURCE, type KbSymbol } from '@dreamer/shared';

/** The dictionary entries of a dream for the prompt's <tradition> block. */
export function describeTradition(entries: readonly KbSymbol[]): string {
  if (!entries.length) return 'none';
  return entries
    .map((e) => {
      const lines = [`${e.title}:`];
      if (e.dreamBook) {
        lines.push(`  dream book (Miller 1901): ${e.dreamBook.summary}`);
        for (const v of e.dreamBook.variants.slice(0, 4))
          lines.push(`  - ${v.condition}: ${v.meaning}`);
      }
      if (e.spiritual) lines.push(`  spiritual: ${e.spiritual.text}`);
      return lines.join('\n');
    })
    .join('\n');
}

/** What the traditional lenses drew on: Miller for the dream book, the articles for the spiritual notes. */
export function traditionalSources(
  entries: readonly KbSymbol[],
): Array<{ title: string; url: string }> {
  const out: Array<{ title: string; url: string }> = [];
  if (entries.some((e) => e.dreamBook)) out.push({ ...KB_DREAM_BOOK_SOURCE });
  for (const e of entries)
    for (const s of e.spiritual?.sources ?? []) if (!out.some((o) => o.url === s.url)) out.push(s);
  return out;
}
