import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { rehypeCta } from './src/lib/rehype-cta.mjs';
import { appStoreLink } from './src/lib/app-store.mjs';

const SITE = 'https://dreamerapp.io';
const ARTICLES = new URL('./src/content/articles/', import.meta.url);

/** Last change of each article (frontmatter `updated`, else `published`) for the sitemap. */
function articleDates() {
  const dates = new Map();
  for (const section of readdirSync(ARTICLES)) {
    const dir = new URL(`${section}/`, ARTICLES);
    let files = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith('.md'));
    } catch {
      continue;
    }
    for (const file of files) {
      const front = readFileSync(new URL(file, dir), 'utf8').split('---')[1] ?? '';
      const date = (key) => front.match(new RegExp(`^${key}:\\s*['"]?([\\d-]+)`, 'm'))?.[1];
      const last = date('updated') ?? date('published');
      if (last) dates.set(`${SITE}/${section}/${file.replace(/\.md$/, '')}`, new Date(last));
    }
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
  markdown: { rehypePlugins: [[rehypeCta, { link: appStoreLink }]] },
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
  // Locally the web interpreter calls the API on :3100, as Caddy does in production.
  vite: {
    server: {
      proxy: {
        '/api/web': {
          target: 'http://localhost:3100',
          rewrite: (p) => p.replace(/^\/api\/web/, '/v1/web'),
        },
        '/d/': {
          target: 'http://localhost:3100',
          rewrite: (p) => p.replace(/^\/d\//, '/v1/web/share/'),
        },
      },
    },
  },
});
