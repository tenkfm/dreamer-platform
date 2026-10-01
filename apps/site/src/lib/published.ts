import { getCollection, type CollectionEntry } from 'astro:content';
import { CLUSTERS, SECTIONS } from './taxonomy';

export type Article = CollectionEntry<'articles'>;

/** Articles that are out, P1 first, then newest first. */
export async function publishedArticles(): Promise<Article[]> {
  return (await getCollection('articles', (a) => !a.data.draft)).sort(
    (a, b) =>
      Number(b.data.p1) - Number(a.data.p1) ||
      b.data.published.getTime() - a.data.published.getTime() ||
      a.data.title.localeCompare(b.data.title),
  );
}

/** "dream-meaning/snakes" -> { section, slug, url }. */
export function addressOf(article: Pick<Article, 'id'>) {
  const [section, slug] = article.id.split('/') as [string, string];
  return { section, slug, url: `/${section}/${slug}` };
}

export async function liveSections() {
  const used = new Set((await publishedArticles()).map((a) => addressOf(a).section));
  return SECTIONS.filter((s) => used.has(s.slug));
}

export async function liveClusters() {
  const used = new Set((await publishedArticles()).map((a) => a.data.cluster));
  return CLUSTERS.filter((c) => used.has(c.slug));
}
