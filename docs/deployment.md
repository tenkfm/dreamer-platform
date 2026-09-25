# Deployment

## Load test (BE-11.3)

### How to run

```bash
pnpm --filter @dreamer/api build
# the API and the worker as two processes, THROTTLE_PER_MINUTE raised (one load machine = one IP)
pnpm --filter @dreamer/api load:users --count=200 --out=users.json   # premium users + tokens (15 min)
BASE_URL=http://localhost:3100 USERS=users.json k6 run apps/api/load/interpretations.js   # VUS=50
BASE_URL=http://localhost:3100 USERS=users.json k6 run apps/api/load/reads.js            # RPS=200, DURATION=60s
pnpm --filter @dreamer/api load:users --cleanup
```

- `interpretations.js` - N people tell a dream at the same moment and poll `/status` (the app's
  fallback) until it is ready. Fails on any failed dream or failed request.
- `reads.js` - a constant 200 requests a second of the app's most frequent reads, spread over
  200 people: journal 40%, a dream 25%, the week 15%, the library 10%, the subscription 10%.
  Fails when p95 is over 300 ms or more than 1% fail; reports each route separately.
- Load users are `@load.dreamer.test`, never created in production.

### Results - 2026-09-25, local

One API process and one worker process (Node 24) on an Apple Silicon laptop; Postgres 16,
PgBouncer (transaction mode, pool 20) and Redis 7 in Docker Desktop; native k6; providers on
their mocks (the LLM answers in ~400 ms). The laptop is not the production machine: the numbers
show the shape and the bottlenecks, the staging run confirms the absolute values.

| Scenario                    | Before                                                     | After                           |
| --------------------------- | ---------------------------------------------------------- | ------------------------------- |
| 50 interpretations at once  | 0 failed, ready p95 7.7 s                                  | 0 failed, ready p95 2.4 s       |
| 100 interpretations at once | -                                                          | 0 failed, ready p95 5.2 s       |
| Reads, 200 req/s for 60 s   | ~100-145 req/s reached, p95 3-4 s, a dream's page p95 11 s | 200 req/s, 0 failed, p95 ~95 ms |

Reads after, per route (p95): journal 86-90 ms, a dream 56 ms, week 34 ms, library 6 ms,
subscription 107 ms; medians 2-10 ms.

### What the test found and changed

- **One query per relation.** Prisma loaded a dream's interpretation, symbols, images and audio
  with a query each - seven round trips for one page. `relationJoins` (schema generator) makes
  a row and its relations one SQL query.
- **The auth check on every request.** "Does this user still exist" is remembered in Redis for a
  minute; deleting the account drops the entry at once.
- **The journal** reads the page's ids and the user's zone in parallel.
- **Worker concurrency.** Interpretations wait on the LLM, not the CPU: `interpret` runs 50 at a
  time (was 20). Any queue can be tuned without a release with `QUEUE_CONCURRENCY_<QUEUE>`
  (e.g. `QUEUE_CONCURRENCY_INTERPRET`) - lower it if kie.ai's rate limit answers 429.
- Reads measured while the worker encoded 50 images on the same laptop had long tails (up to
  seconds): the worker and the API belong on separate resources in production.
- The E2E journey (BE-11.2), run on the same stack, found BullMQ refusing job ids with ":" -
  fixed before this test.

### Settings

| Setting                                            | Value                                                           | Why                                                                   |
| -------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| `QUEUE_CONCURRENCY_INTERPRET`                      | 50 (default)                                                    | 50 simultaneous interpretations held; raise with the LLM's rate limit |
| dream-image / tts / share-card                     | 10 / 10 / 2                                                     | provider-bound / provider-bound / CPU (Chromium)                      |
| Prisma pool (`connection_limit` in `DATABASE_URL`) | 20 per process                                                  | the default was 17 on this machine; 20 fits PgBouncer's pool          |
| PgBouncer                                          | transaction mode, `DEFAULT_POOL_SIZE` 20, `MAX_CLIENT_CONN` 200 | as in docker-compose                                                  |
| `THROTTLE_PER_MINUTE`                              | 120 in production                                               | per client IP; raised only for a load test from one machine           |

### Still to do (staging)

- The same two scenarios against staging with the LLM on its mock, then a small run (5-10
  dreams) with the real model to see its latency and kie.ai's rate limit (PROGRESS.md,
  blockers). Record the numbers here.
