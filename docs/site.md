# Marketing site (`apps/site`)

The public site at `dreamerapp.io`: a landing page that explains Dreamer and the research behind
it, links to the App Store, and a library of articles written for search. Astro, fully static -
every page is plain HTML, so search engines read it without running JavaScript.

```bash
pnpm dev:site                          # http://localhost:5190
pnpm --filter @dreamer/site build      # static files in apps/site/dist
pnpm --filter @dreamer/site preview    # serve the build
```

## Pages

| Path                     | What                                                                       |
| ------------------------ | -------------------------------------------------------------------------- |
| `/`                      | Landing: how it works, three lenses, the science, screens, articles, FAQ   |
| `/articles`              | Every section with its newest articles                                     |
| `/articles/topic/<slug>` | One section (`src/lib/categories.ts`), every article in it                 |
| `/articles/<slug>`       | An article: FAQ, sources, the app block, three related articles            |
| `/support`               | Subscription, account deletion, contact                                    |
| `/privacy`, `/terms`     | Placeholders until the legal texts are written - `noindex`, not in sitemap |

Design: tokens, fonts, glass and sky from `Dreamer-Web-Handoff`; the app is drawn at 390 px, the
site widens the same look for desktop. Screens are the handoff renders as WebP
(`public/images/screens/<name>-390|780.webp`). Product facts (App Store link, support email,
company) live in `src/lib/site.ts`.

## SEO

- One `<title>` and meta description per page, canonical URL without a trailing slash, Open
  Graph and Twitter card (`public/images/og.jpg`), `apple-itunes-app` smart banner.
- Structured data: `MobileApplication`, `WebSite` and `FAQPage` on the landing; `Article`,
  `BreadcrumbList` and `FAQPage` on articles; `CollectionPage` / `BreadcrumbList` on lists.
- `sitemap-index.xml` (generated, articles carry `lastmod` from `updated` / `published`) and
  `robots.txt`. A section without articles gets no page, no link and no sitemap entry; `noindex`
  pages (legal placeholders, 404) stay out of it.
- Every article links to its section and to three others, so none is an orphan.
- `Caddyfile`: one URL per page (`www`, `.html` and a trailing slash redirect to the canonical
  address), a year of immutable caching for hashed assets and fonts, a week for images, security
  headers, the 404 page with a real 404 status.
- Lighthouse (mobile, 2026-10-01): performance 99-100, SEO 100, best practices 100,
  accessibility 95 - the only flag is the white logo over the sky, which is the brand and exempt
  as a logotype.

## Articles

One Markdown file per article in `src/content/articles/`; the file name is the URL slug.
The frontmatter is validated at build time (`src/content.config.ts`) - a bad field fails the
build:

```yaml
---
title: 'How to Remember Your Dreams: 7 Habits That Work' # 10-80 characters; quote it if it has ": "
description: Why dreams fade ... # 70-170 characters - the search snippet
category: remembering-dreams # a slug from src/lib/categories.ts
keyword: how to remember your dreams # the search phrase it is written for
published: 2026-10-01
updated: 2026-11-01 # optional
faq: # optional, up to 6 - shown on the page and as FAQPage data
  - q: Why can’t I remember my dreams?
    a: ...
sources: # optional - studies and books the article relies on
  - Aspy, D. J. (2016). ... Consciousness and Cognition, 42, 181-203.
draft: false # true keeps it out of the build
---
```

Writing rules: plain hyphen "-", never an em dash; claims about research name a real, checkable
source in `sources`; no medical promises - Dreamer is a tool for reflection; end with a short
paragraph about how Dreamer fits (a blockquote). The three articles in the folder are the
reference for tone and length.

## Deploy

Railway, project `dreamer`, service `site` (in the `staging` environment for now - the site does
not talk to the API), built from `apps/site/Dockerfile` (`RAILWAY_DOCKERFILE_PATH`): Astro builds
the HTML, Caddy (`apps/site/Caddyfile`) serves it on `$PORT`. A push to main deploys it with api
and worker (`.github/workflows/deploy.yml`); by hand:
`railway up --service site --environment staging`. Locally:
`docker build -f apps/site/Dockerfile -t dreamer-site . && docker run -p 5191:8080 dreamer-site`.

Domains `dreamerapp.io` and `www.dreamerapp.io` point at the service (Cloudflare CNAMEs, proxied
for the CDN cache); Caddy redirects `www` to the apex.

After the first deploy: add `dreamerapp.io` to Google Search Console and Bing Webmaster Tools
(DNS verification on Cloudflare) and submit `https://dreamerapp.io/sitemap-index.xml`. The App
Store link (`site.appStoreUrl`) works once the app is released.
