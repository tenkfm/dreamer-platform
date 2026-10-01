import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static HTML for every page: the site exists to be found by search engines.
export default defineConfig({
  site: 'https://dreamerapp.io',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Scope by class, so a class a page passes to a component (a phone's size) is styled by the page.
  scopedStyleStrategy: 'class',
  integrations: [
    sitemap({
      // Placeholder legal pages stay out of the index until the real texts are published.
      filter: (page) => !/\/(privacy|terms)$/.test(page),
    }),
  ],
  server: { port: 5190, host: true },
});
