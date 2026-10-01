/** "dream-meaning/snakes" -> { section, slug, url }. */
export function addressOf(article: { id: string }) {
  const [section, slug] = article.id.split('/') as [string, string];
  return { section, slug, url: `/${section}/${slug}` };
}
