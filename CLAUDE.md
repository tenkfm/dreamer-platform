# Dreamer platform - instructions for Claude Code

The backend of the Dreamer iOS app (`apps/api`), the web app (`apps/web`) and what they share
(`packages/shared`). README.md has the quick start; `docs/` has the why.
Conventions mirror Creogen Studio (`~/Work/creogenstudio`); when something is not spelled out here,
do what Creogen does. Creogen is reference only - never change anything in it.

## Standing rules

- **Never push. Never deploy without asking.** A deploy to production, a migration on production,
  an email to real people or anything else outside this machine happens only after Tony's explicit
  "yes" - `deploy/deploy.sh prod` refuses without `--confirm-prod` for that reason.
- **Secrets by name only.** Never print, commit or paste a value (`.env` is git-ignored,
  `.env.example` and `deploy/env.example` hold names). Read a value into a variable, never echo it.
- **Dream texts, notes, emails and tokens never go into logs, analytics or alerts.** Log ids and
  counts. Query strings are not logged (search words, link tokens, the kie callback secret).
- **Never write to another project's database or to production.** Tests use `dreamer_test` and
  Redis db 1; the dev database is `dreamer` on localhost:57432. `prisma migrate reset` and
  `db:reset` drop data - ask first.
- A missing key, account or decision: build it on the mock provider, add a blocker to
  `../Dreamer-Backend-Tasks/PROGRESS.md`, move on. Never invent a value (model names, prices, ids).

## Before you finish any change

`pnpm lint && pnpm typecheck && pnpm test` - all three must pass (about 2 minutes; the API suite
needs `pnpm infra:up`). Also:

- an endpoint or schema changed -> `pnpm contract` and commit `openapi.yaml` (CI runs `contract:check`);
- `packages/shared` changed -> it is rebuilt by those scripts; `pnpm build:shared` for anything else;
- behaviour changed -> the doc in `docs/` that describes it;
- UI changes -> open the screen at 390 x 844 and compare it with
  `../Dreamer-Web-Handoff/screens/<NN>-<Name>.png`.

Commands that cost money or time (only on purpose): `pnpm eval`, `measure:stream`, `measure:tts`,
`library:drafts` call real models with real keys; k6 load tests; `test:coverage` (~2 min).

## API (`apps/api`)

Where things are: `src/<module>/` (controller, service, processor per module), `prisma/` (schema,
migrations, seeds), `prompts/<name>/vN.md`, `test/` (e2e against real Postgres and Redis),
`scripts/` (eval, measurements, journey, smoke), `docs/architecture.md` for the map.

- **A new endpoint** = zod schema in `packages/shared` -> `ZodValidationPipe` -> handler -> test ->
  entry in `src/contract/endpoints.ts` -> `pnpm contract`. Errors are `AppException(code)` with a
  code from `packages/shared/src/api/errors.ts`; the filter gives every failure one shape.
- **Rules both web and API need** (pricing, access, insights, library, DTOs) live in
  `packages/shared` with a test.
- **Every generative model goes through the one kie.ai client** (`src/ai/kie`), records its cost
  in `ai_usage`, and takes its model name and URL from env only. Provider tests use mocks.
- **Queues**: BullMQ through `QueueService`; job ids built with `jobId(...)` (BullMQ refuses `:`);
  a handler is idempotent and safe to retry. Exactly one worker process runs every queue.
- **Dream text and notes are encrypted** (`DreamTextCipher`); search reads the plaintext through
  `reindexDream` only.
- **Migrations** must work with the previous release (a rollback swaps the image, not the
  schema): add first, drop a release later. Never edit an applied migration.
- Scripts that need Nest DI run with `node -r @swc-node/register` (tsx drops decorator metadata).
- Code comments explain why, not what. Plain hyphen "-", never an em dash, in code, copy and docs.

## Web (`apps/web`)

Design source: `../Dreamer-Web-Handoff` (read its `CLAUDE.md` and `docs/` before changing a screen).

### Architecture rules (enforced by ESLint)

- `apps/web/src` layers: `shared -> data -> entities -> features -> widgets -> pages -> app`.
  Imports point leftward only. Another slice is imported through its `index.ts` only.
- A feature never imports another feature (same for widgets and pages) - compose them one layer up.
- Data is reached only through `useGateways()` (`src/data/contracts.ts`). A new endpoint means:
  contract -> mock implementation -> http implementation -> query key in `shared/api/query-keys.ts`.
- Every route is in `shared/config/paths.ts`; no path string literals elsewhere.

### Design rules

- Tokens only: colours, type, radii and shadows from `tokens.css` via Tailwind. No hex values or
  arbitrary font sizes in feature code.
- Titles weight 500, never bold. Copy is final English: keep it verbatim, curly apostrophes, plain hyphen "-", never an em dash.
- Glass = `.glass*` classes. Entrances use `<Enter delay>` / `.e`; they are settled after playing
  (`shared/lib/motion.ts`) because a lingering opacity animation stops `backdrop-filter` in Chrome.
- Full-height screens use `Screen` + `Spacer` (capped gaps from the 844 px design, graceful on short phones).
- Every animation must respect `prefers-reduced-motion` (handled globally in `motion.css`; JS-driven motion checks `useReducedMotion`).
- Real `<button>` / `<a>` / `<label>`, `aria-label` on icon-only buttons, visible focus rings.

### React

- The React Compiler lint rules are on: no synchronous `setState` in effects (derive, adjust during
  render, or re-mount with a `key`), no mutation of values captured during render.
- Server state: React Query. Client flow state: `createPersistedStore` (selectors must return primitives or stable references).
