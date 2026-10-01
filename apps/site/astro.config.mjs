import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const SITE = 'https://dreamerapp.io';
const ARTICLES = new URL('./src/content/articles/', import.meta.url);

/** Last change of each article (frontmatter `updated`, else `published`) for the sitemap. */
function articleDates() {
  const dates = new Map();
  for (const file of readdirSync(ARTICLES).filter((f) => f.endsWith('.md'))) {
    const front = readFileSync(new URL(file, ARTICLES), 'utf8').split('---')[1] ?? '';
    const date = (key) => front.match(new RegExp(`^${key}:\\s*['"]?([\\d-]+)`, 'm'))?.[1];
    const last = date('updated') ?? date('published');
    if (last) dates.set(`${SITE}/articles/${file.replace(/\.md$/, '')}`, new Date(last));
  }
  return dates;
}
const lastChanged = articleDates();

// Static HTML for every page: the site exists to be found by search engines.
export default defineConfig({
  site: SITE,
  trailingSlash: 'never',
  build: { format: 'file' },
  // Scope by class, so a class a page passes to a component (a phone's size) is styled by the page.
  scopedStyleStrategy: 'class',
  integrations: [
    sitemap({
      // Placeholder legal pages stay out of the index until the real texts are published.
      filter: (page) => !/\/(privacy|terms)$/.test(page),
      serialize: (item) => {
        const lastmod = lastChanged.get(item.url);
        return lastmod ? { ...item, lastmod: lastmod.toISOString() } : item;
      },
    }),
  ],
  server: { port: 5190, host: true },
});
