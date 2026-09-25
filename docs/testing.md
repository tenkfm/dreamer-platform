# Testing

`pnpm test` - shared, web and API. The API alone: `pnpm --filter @dreamer/api test`, with
coverage: `test:coverage` (what CI runs).

## Layout (apps/api)

- `src/**/*.spec.ts` - units: pure rules and adapters (prompts, eval checks, state machines,
  App Attest verification, storage and provider clients with `fetch` / SDK stubs).
- `test/**/*.e2e.spec.ts` - the real `AppModule` over HTTP (`createTestApp`), real Postgres
  (`dreamer_test`) and Redis (db 1); queues are recorded (`fakeQueue`) and their jobs run
  directly, so a test drives the worker step by step.
- `test/**/*.db.spec.ts` - SQL-heavy services against the test database.
- Providers are never called: LLM (`MockLlmProvider`, `fakeOpenAi`), kie.ai (`fakeKie`,
  `MockKieClient`), Apple (`fakeApple` - JWKS, App Attest CA chain), RevenueCat, PostHog,
  ElevenLabs, APNs (local HTTP/2), Resend (`MemoryTransport`). Provider keys are blanked in
  `test/setup.ts` even if a developer's `.env` has them.
- Test data: `test/factories.ts` (`aUser`, `aSubscription`, `aDream`, `anInterpretedDream`),
  `signedInUser` for a user with a session.

## Isolation

Test files run one at a time (`fileParallelism: false`) on their own database, and
`resetDatabase()` truncates every table before a test. Creogen's lesson - clean up by test user,
not by table - comes from integration tests sharing a database in parallel or next to seeded
data; here the test database is separate from development data and no two files run at once,
so truncation is both total and cheaper. If the suite ever runs files in parallel, switch to
per-user cleanup (delete the users a test created; everything cascades).

## Coverage

`vitest.config.ts` fails the run below 85% of lines overall and 80% in each of `auth`, `dreams`,
`subscriptions` and `interpretation`. CI prints the summary on the job page and keeps
`coverage-summary.json` as an artifact. At BE-11.1: 97% of lines; the full API run takes
about 100 s locally (target: under 3 minutes).

## The E2E journey (BE-11.2)

`apps/api/scripts/e2e-journey.ts` walks one person through the product against a running stack

- the API and the worker as separate processes over Postgres and Redis:

sign in (email link from the outbox) -> quiz -> subscription (a RevenueCat webhook) -> tell a
dream -> Analysis until ready -> interpretation in the chosen lens -> image, and its file served
-> voice-over with word timings -> journal and search -> week insight -> share card -> export ->
delete the account, and its files gone.

- **CI** (job `verify`): after the unit tests and the boot check, providers on their mocks.
- **Locally**: build, start `dist/main.js` (RUN_WORKERS=false) and `dist/worker.js`
  (RUN_WORKERS=true) from the repo root with `PORT`, `APP_URL` and `REVENUECAT_WEBHOOK_AUTH`,
  then `E2E_BASE_URL=... E2E_OUTBOX=$PWD/.outbox E2E_REVENUECAT_WEBHOOK_AUTH=...
pnpm --filter @dreamer/api e2e:journey`. About 5 s.
- **Staging smoke** (by hand, real providers): `E2E_BASE_URL=https://staging-api.<domain>
E2E_REFRESH_TOKEN=<test account> pnpm --filter @dreamer/api e2e:journey` - signs in with the
  test account's refresh token, expects its sandbox purchase, and deletes the account only
  with `E2E_DELETE_ACCOUNT=true`.

Its first runs found what the in-process suites could not: job ids BullMQ refuses (":" in
them - account deletion and the image push never queued), local media URLs missing the `/v1`
prefix. `QueueService.add` and the test queue now refuse such ids.

## Known intermittent failures

Seen about once in four full runs locally (2026-09-25), never reproduced by rerunning the file:

- **Fixed - clock skew**: rows get `createdAt` from Postgres's clock, a time window ends at Node's
  `new Date()`; in Docker the database ran about 1 ms ahead, so a row written just before a
  measurement could fall outside it (`monitoring.e2e` spend test). Tests that write and then
  measure a window pass a `now` a few seconds ahead.
- **Open - a row written a moment ago answers 404** (`privacy.e2e` "still reads a dream written
  before encryption", `dream-audio.e2e` deleting a just-interpreted dream) and once an admin
  report answering 401 right after sign-in (`admin.e2e`). Ruled out: time filters on those queries
  (none), application code deleting dreams or users in the background (none outside the explicit
  routes and the account-deletion job, which tests do not run), leftover API or worker processes,
  a second test process. Files run one at a time and every suite truncates in `beforeEach`. If
  it shows up in CI, run the file with `--sequence.seed` of the failing run and log
  `resetDatabase` calls with timestamps.
