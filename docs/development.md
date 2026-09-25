# Development

Day-to-day work on the API. First run: README (quick start, about 10 minutes). Standing rules:
CLAUDE.md. Tests in depth: docs/testing.md.

## Running it

```bash
pnpm infra:up                 # Postgres 57432, PgBouncer 57433, Redis 57379 (docker compose)
pnpm dev:api                  # API + worker in one process, watch mode, :3100
pnpm dev:web                  # the web app on :5183
```

Production runs the API and the worker as two processes. To see that split locally (a queue
that waits for the worker, a job that runs elsewhere):

```bash
RUN_WORKERS=false pnpm dev:api
pnpm --filter @dreamer/api dev:worker
```

Everything reads the repo-root `.env` (`pnpm setup:env` writes one). Without a provider key the
provider runs on a mock and the log says so at start - the LLM answers a fixed interpretation,
images and voice come from the mock kie.ai client, emails land in `apps/api/.outbox/`, files in
`apps/api/.storage/` (served at `/v1/dev/media/*`), pushes and analytics are only recorded.

With real keys in your `.env` the real providers run - and cost money. kie.ai callbacks cannot
reach localhost; the API polls the task instead (a tunnel in `KIE_CALLBACK_URL` makes callbacks
work too).

Useful while running:

- the admin: http://localhost:3100/admin (`ADMIN_BASIC_AUTH_*` from `.env`);
- the queues: `node_modules/.bin/dotenv -e ../../.env -- node dist/cli/queues.js` from
  `apps/api` after `pnpm --filter @dreamer/api build` (counts, `failed <queue>`, `retry`, `clean`);
- logs are pretty-printed in development; every line of a request has its `reqId` (also the
  `x-request-id` response header), every line of a job its queue, job id and attempt;
- sign in without the app: `POST /v1/auth/email/request`, the link's token from `.outbox/`, then
  `POST /v1/auth/email/verify` (docs/api.md, "Try it"). Five emails an hour per address and IP -
  locally that runs out; the counters are `rl:magic:*` in Redis db 0.

## The database

- Schema: `apps/api/prisma/schema.prisma`. The app connects through PgBouncer
  (`DATABASE_URL`), Prisma Migrate straight to Postgres (`DIRECT_URL`).
- **A schema change**: edit the schema, then
  `pnpm --filter @dreamer/api exec dotenv -e ../../.env -- prisma migrate dev --name <what>` -
  it writes `prisma/migrations/<time>_<what>/migration.sql` and applies it. Read the SQL,
  commit it with the change.
  - It must work with the release before it (a rollback swaps the image, not the schema): add
    columns nullable or with a default; rename = add, copy, switch, drop a release later.
  - Never edit a migration that has been applied anywhere; write a new one.
  - Raw SQL the schema cannot say (the search function, the GIN index) goes into the migration
    by hand, with a comment.
- `pnpm db:seed` - Anna with five dreams (idempotent). `pnpm --filter @dreamer/api db:seed-library`
  - the symbol library (`--overwrite` after editing the texts).
- `pnpm db:studio` - Prisma Studio. Dream texts and notes are ciphertext there (`v1:...`): that is
  the encryption at rest working.
- `prisma migrate reset` / `pnpm --filter @dreamer/api db:reset` drop the dev database - ask
  before running them, and never against anything but localhost.
- Tests use their own database `dreamer_test` (created and migrated by the test setup) and
  Redis db 1; they truncate between tests and never touch `dreamer`.

## Tests

```bash
pnpm test                                                    # everything, ~1.5 min
pnpm --filter @dreamer/api exec vitest run test/dreams.e2e.spec.ts   # one file
pnpm --filter @dreamer/api exec vitest run -t "search"       # by name
pnpm --filter @dreamer/api test:coverage                     # with thresholds, as CI
```

Unit specs sit next to the code (`src/**/x.spec.ts`), e2e suites in `test/` run the real
`AppModule` against the test Postgres and Redis with the providers mocked. The helpers
(`createTestApp`, `signedInUser`, `fakeQueue`, factories) are described in docs/testing.md.

## Adding things

**An endpoint**

1. Request and response schemas in `packages/shared/src/api/` (zod), exported from its index.
2. The controller validates with `ZodValidationPipe`, answers errors as `AppException(code)`.
   Private by default; `@Public()`, `@RequiresPremium()`, `@UserRateLimit()`, `@Attested()` as needed.
3. An e2e test for the happy path and each refusal.
4. An entry in `src/contract/endpoints.ts`, then `pnpm contract`; bump `CONTRACT_VERSION`
   (minor for an addition). CI refuses a breaking change to `/v1` - that is a `/v2` endpoint.
5. docs/api.md if the app needs to know more than the contract says.

**A background job**

1. A queue in `src/queue/queue.constants.ts` if none fits (retries, concurrency).
2. Enqueue with a deterministic `jobId(...)` - the same work must get the same id.
3. The handler re-reads the rows and is idempotent: a repeat, a retry or a vanished row
   ends quietly (throw `AppException` for "nothing to do", a plain error for "try again").
4. Register it in the module's processor (`registerWorker`) - it runs only where `RUN_WORKERS`.

**A model or provider call**: through the kie.ai client (or `LlmService`), recorded in
`ai_usage` with its cost; the model name from env; a mock for tests. docs/ai.md.

**Shared rules** (pricing, access, insights, library content): `packages/shared` with a test;
the web app and the API import the same function.

## Before a commit

`pnpm lint && pnpm typecheck && pnpm test`, the contract regenerated if an endpoint changed, the
doc that describes the behaviour updated. Commit messages say what changed and why. Never push -
see CLAUDE.md.
