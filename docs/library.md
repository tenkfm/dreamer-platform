# Symbol library

The Library screen (search, the shelves Popular / Love / Fear / Animals / Places / People, a
symbol's page) and, in phase 2, the web's SEO pages.

## Content (BE-07.1)

- Source: `packages/shared/src/api/library-content.ts` (+ `library-content-more.ts`, and
  `library-content-kb.ts` - 40 symbols from the symbol dictionary, BE-17.4) - 100 symbols, each with a meaning (2-6 words), a description, a reflection question, the three
  lenses, synonyms for search, a glyph, shelves, a popularity and related symbols. The first
  sixteen are the web demo's, word for word (a test holds them together); `popularity` puts the
  design's eight "most searched dreams" first on Popular.
- **Status: LLM drafts, to be proofread by a person before launch** (PROGRESS.md, blockers).
- New symbols: `pnpm --filter @dreamer/api library:drafts --titles="Rain,Snow"` asks the LLM
  (prompt `apps/api/prompts/library-symbol/v2.md`) and writes drafts to
  `apps/api/eval/reports/`; a person proofreads them and adds the good ones to the content
  file. Nothing goes from the LLM to users directly. v2 writes the published length and takes
  the Dream book and Spiritual lenses from the symbol's dictionary entry (`apps/api/kb/symbols.jsonl`,
  found by name or synonym), because the symbol page lists those sources under the lenses
  (`traditionalSources`) - a lens must not say something its source does not.
- Database: `library_symbols`. `pnpm --filter @dreamer/api db:seed-library` creates missing
  symbols and leaves existing ones as the admin edited them; `--overwrite` resets them to the
  file. It holds no personal data, so it may run in production - on Tony's go-ahead. The demo
  seed (`db:seed`) runs it too.
- Tile images: `imageKey` (`library/<slug>.webp` in R2), empty until images are made.

## API (BE-07.2)

- `GET /v1/library/symbols?q&category&cursor&limit` - tiles, most popular first. `category` is
  a shelf; `q` is a case-insensitive search over titles, meanings and synonyms, across every
  shelf (someone typing looks for one symbol - the web demo's rule too). `%` and `_` in `q` are
  plain text.
- `GET /v1/library/symbols/:slug` - the page: description, question, the three lenses and the
  related symbols that are published, in their order. Unpublished or unknown: 404.
- Same content for everyone, so answers are cached in Redis by query under a library version
  (`library:version`); an admin edit (BE-09) and `db:seed-library` bump it, and entries expire
  after 10 minutes anyway. A cached answer takes a few milliseconds.

## Tile images

Every symbol has a 16:9 tile image in `apps/api/assets/library/<slug>.webp` (1280x720, about
90 KB), generated on kie.ai with `gpt-image-2-text-to-image` in one style: a soft pastel palette
and morning light, the symbol large (at least a third of the frame), a setting that fits it, adult
people seen whole or from behind, frightening symbols shown gently. The library seed
(`syncLibraryImages`, run by `SEED_LIBRARY_ON_START` and `pnpm db:seed-library`) puts a new or
changed file into storage under `library/<slug>-<hash>.webp` and sets the symbol's `imageKey` -
replacing an image is replacing the file. A test fails when a symbol has no image.

A new symbol's tile: its scene (what is in the frame) goes into
`apps/api/scripts/library-scenes.json`, then
`KIE_IMAGE_MODEL=gpt-image-2-text-to-image pnpm --filter @dreamer/api library:images` (paid, one
image per symbol without a file; `--slugs=a,b --redo` remakes chosen ones). The style sentence is
fixed in `scripts/library-images.ts`; the cost is recorded in `ai_usage` (kind `library`).
