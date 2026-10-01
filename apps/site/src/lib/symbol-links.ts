import { addressOf } from './address';
import { CLUSTERS } from './taxonomy';

interface Article {
  id: string;
  data: { title: string };
}

/** Words that say nothing about the dream's image. */
const STOP = new Set(
  'dream dreams dreaming dreamed about meaning means mean spiritual recurring what when why your you the a an of in on to and or my someone being getting having same into with who what is it'.split(
    ' ',
  ),
);

const IRREGULAR: Record<string, string> = {
  teeth: 'tooth',
  wolves: 'wolf',
  mice: 'mouse',
  knives: 'knife',
  leaves: 'leaf',
  women: 'woman',
  men: 'man',
  children: 'child',
};

/** The singular of a word, roughly - enough to meet "Snakes" and "snake" (shared with the browser). */
export function stem(word: string): string {
  const w = word.toLowerCase();
  if (IRREGULAR[w]) return IRREGULAR[w];
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
  return w;
}

interface IndexEntry {
  url: string;
  title: string;
  terms: string[];
  /** The cluster's overview article - preferred when two articles fit as well. */
  hub?: boolean;
}

/** The article for a dream symbol ("A black snake" -> /dream-meaning/snakes), if one fits. */
export function articleFor(
  symbol: string,
  index: IndexEntry[],
): { url: string; title: string } | null {
  const words = new Set(
    symbol
      .split(/[^a-zA-Z]+/)
      .filter(Boolean)
      .map(stem),
  );
  // Every image word of the article in the symbol, the article naming most of them first
  // ("Killing the snake" -> killing-a-snake, not snakes); else the best partial match.
  const score = (a: { terms: string[] }) => a.terms.filter((t) => words.has(t)).length;
  const byScore = (a: IndexEntry, b: IndexEntry) =>
    score(b) - score(a) || Number(!!b.hub) - Number(!!a.hub) || a.terms.length - b.terms.length;
  const full = index.filter((a) => score(a) === a.terms.length).sort(byScore);
  const partial = index.filter((a) => score(a) > 0).sort(byScore);
  return full[0] ?? partial[0] ?? null;
}

/**
 * For the web interpreter: each dream-meaning article with the image words of
 * its URL ("snakes" -> snake), so a symbol like "A black snake" can link to the
 * article about it. Matching runs in the browser.
 */
export function symbolIndex(articles: Article[]): IndexEntry[] {
  const hubs = new Set<string>(CLUSTERS.map((c) => c.hub));
  return (
    articles
      .filter((a) => addressOf(a).section === 'dream-meaning')
      .map((a) => {
        const { slug, url } = addressOf(a);
        const terms = slug
          .split('-')
          .filter((w) => w.length > 2 && !STOP.has(w))
          .map(stem);
        return { url, title: a.data.title, terms: [...new Set(terms)], hub: hubs.has(a.id) };
      })
      .filter((a) => a.terms.length > 0)
      // Specific articles (one image word) before broad ones, so "snake" finds /snakes first.
      .sort((a, b) => a.terms.length - b.terms.length)
  );
}
