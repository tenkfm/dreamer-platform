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

| Path                                                                   | What                                                                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `/`                                                                    | Landing: how it works, three lenses, the science, screens, articles, FAQ                          |
| `/articles`                                                            | Every section with its first articles                                                             |
| `/dream-meaning`, `/sleep`, `/lucid-dreaming`, `/dream-interpretation` | A section (`src/lib/taxonomy.ts`), its articles grouped by cluster                                |
| `/<section>/<slug>`                                                    | An article (`src/pages/[section]/[slug].astro`)                                                   |
| `/support`                                                             | Subscription, account deletion, contact                                                           |
| `/privacy`, `/terms`                                                   | Privacy policy and terms of use (October 2026), Markdown in `src/legal/`; indexed, in the sitemap |

Every page ends with the app download block (`AppPromo`); the landing and articles place their
own. App Store links carry the page as a campaign tag (`ct=seo_<slug>`, `src/lib/app-store.mjs`);
App Store Connect reports installs per tag once its provider token is filled in there.

An article page: breadcrumbs, H1, the short answer box, a soft CTA, the table of contents (a
sticky sidebar with the app card on desktop, a collapsible block on phones), the body, the FAQ,
sources, the "Decode your own dream" block and related articles - a cluster's hub lists its whole
cluster, every other article links back to the hub. The body's `<!-- cta -->` becomes the
contextual CTA and tables get a scrolling wrapper (`src/lib/rehype-cta.mjs`, on the unified
Markdown processor `@astrojs/markdown-remark`). After changing that plugin, clear the content
cache (`rm -rf apps/site/.astro apps/site/node_modules/.astro`) - rendered articles are cached.

Design: tokens, fonts, glass and sky from `Dreamer-Web-Handoff`; the app is drawn at 390 px, the
site widens the same look for desktop. Screens are the handoff renders as WebP
(`public/images/screens/<name>-390|780.webp`). Product facts (support email, company) live in
`src/lib/site.ts`.

The product name is **Mooncatch: Dream Meaning** ("Mooncatch" in running text, `site.name` /
`site.fullName`); the company is BrainCode Sp. z o.o. The legal texts describe the processors and
retention of `docs/security.md`: change them together.

## Cookie banner and ad pixels

The Meta and TikTok pixels load through `src/scripts/consent.ts` (rules in
`src/lib/consent-rules.ts`, tested). Caddy answers `/api/site.json` with the visitor's country
(Cloudflare's `CF-IPCountry`) and the pixel ids from the site service env, `META_PIXEL_ID` and
`TIKTOK_PIXEL_ID` (unset = that pixel never loads; change them without a rebuild).

- EU/EEA, UK and its dependencies, Switzerland, or an unknown country: "Accept / Reject" (equal
  buttons); no pixel before "Accept" - ePrivacy and the GDPR require it.
- Everywhere else: the pixels load with the page, a notice offers "Opt out"; a Global Privacy
  Control signal counts as an opt-out (CCPA).
- The choice lives in `localStorage` (`mc.consent`); "Your privacy choices" in the footer opens
  the banner again. Pixel events: `PageView`, `AppStoreClick` (any App Store link),
  `InterpretSubmit`, `ViewContent` (a reading shown), `Lead` / `SubmitForm` (an email left) -
  names only, never a dream or an email. The privacy policy's "Cookies" section describes this:
  change both together.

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

The 100 articles follow Tony's content plan, `apps/site/scripts/content-plan.json` (title, keyword,
extra keywords, URL, cluster, angle, CTA hook per article). How they are written - format,
structure, keywords, links, sources, CTA - is in [site-articles.md](site-articles.md). Studies an
article may cite are only those in `src/lib/sources.ts`. Check articles with
`pnpm --filter @dreamer/site check:articles [slug ...]`; the build validates the frontmatter
(`src/content.config.ts`).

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
