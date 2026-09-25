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
