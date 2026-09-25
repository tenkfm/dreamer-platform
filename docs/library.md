# Symbol library

The Library screen (search, the shelves Popular / Love / Fear / Animals / Places / People, a
symbol's page) and, in phase 2, the web's SEO pages.

## Content (BE-07.1)

- Source: `packages/shared/src/api/library-content.ts` (+ `library-content-more.ts`) - 60
  symbols, each with a meaning (2-6 words), a description, a reflection question, the three
  lenses, synonyms for search, a glyph, shelves, a popularity and related symbols. The first
  sixteen are the web demo's, word for word (a test holds them together); `popularity` puts the
  design's eight "most searched dreams" first on Popular.
- **Status: LLM drafts, to be proofread by a person before launch** (PROGRESS.md, blockers).
- New symbols: `pnpm --filter @dreamer/api library:drafts --titles="Rain,Snow"` asks the LLM
  (prompt `apps/api/prompts/library-symbol/v1.md`) and writes drafts to
  `apps/api/eval/reports/`; a person proofreads them and adds the good ones to the content
  file. Nothing goes from the LLM to users directly.
- Database: `library_symbols`. `pnpm --filter @dreamer/api db:seed-library` creates missing
  symbols and leaves existing ones as the admin edited them; `--overwrite` resets them to the
  file. It holds no personal data, so it may run in production - on Tony's go-ahead. The demo
  seed (`db:seed`) runs it too.
- Tile images: `imageKey` (`library/<slug>.webp` in R2), empty until images are made.
