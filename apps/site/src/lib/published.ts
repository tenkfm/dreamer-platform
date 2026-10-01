import { getCollection } from 'astro:content';
import { CATEGORIES } from './categories';

/** Articles that are out, newest first. */
export async function publishedArticles() {
  return (await getCollection('articles', (a) => !a.data.draft)).sort(
    (a, b) => b.data.published.getTime() - a.data.published.getTime(),
  );
}

/** Sections that have at least one article - an empty one gets no page, no link, no sitemap entry. */
export async function liveCategories() {
  const used = new Set((await publishedArticles()).map((a) => a.data.category));
  return CATEGORIES.filter((c) => used.has(c.slug));
}
