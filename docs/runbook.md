# Incident runbook

What to check and do when something breaks, written so anyone with server access can act without
the person who built it. Commands assume the prod stage; for staging replace `prod` with
`staging`. Every production change here (restart, env change, restore) is announced in the team
chat first; a restore or a deploy needs Tony's yes.

## The first five minutes (any alert)

```bash
curl -s https://api.<domain>/health            # 200 {"services":{"database":"up","redis":"up"}}, 503 names what is down
ssh dreamer-deploy@<server>
docker ps --filter name=dreamer-prod --format '{{.Names}}\t{{.Status}}'
docker exec dreamer-prod-worker node dist/cli/queues.js          # waiting / active / failed / oldest waiting per queue
docker logs --since 30m dreamer-prod-worker 2>&1 | grep -E '"level":(40|50)' | tail -50   # warnings and errors
docker logs --since 30m dreamer-prod-api 2>&1 | grep '"level":50' | tail -20
df -h / && docker system df
```

The admin: `https://api.<domain>/admin` -> Reports -> **Health** (the same numbers the alerts use:
failed jobs per queue, provider failures, p95, spend, last backup) and **AI cost**.

Logs are JSON lines (pino) with `reqId`, and inside a job `queue`, `jobName`, `jobId`,
`attempt`. They never hold dream text, notes, emails or tokens - do not add any while debugging.

## The LLM is unavailable

**Alert**: "AI provider kie: N of M calls failed" or "Interpretations are slow: p95 ...".

1. Is the fallback carrying it? Admin -> Health -> providers: `google` calls succeeding means
   users still get interpretations (slower, maybe different style) - not an outage yet.
2. Why is the primary failing? `docker logs --since 30m dreamer-prod-worker 2>&1 | grep 'LLM kie'`
   shows the class: `timeout`, `rate_limited`, `server_error`, `network`, `invalid_output`.
   - `rate_limited` / credits: the kie.ai account (balance, rate limits) - top up.
   - `server_error` / `network`: kie.ai status; nothing to do but wait, the fallback serves.
   - `invalid_output` after a model change: roll the model back (`KIE_LLM_MODEL`, below).
3. Both providers failing: new dreams end `failed` with `PROVIDER_UNAVAILABLE`; the app shows
   "Try again". Nothing is lost: the user's text is saved.
4. Switching a model or provider is an env change on the server - no release:
   edit `/srv/dreamer/prod/.env` (`KIE_LLM_MODEL`, `GEMINI_FALLBACK_MODEL`, `LLM_TIMEOUT_MS`), then
   `cd /srv/dreamer/prod/src && STAGE=prod DREAMER_ENV_FILE=../.env IMAGE_TAG=$(cat ../current-tag) API_PORT=3100 docker compose -p dreamer-prod -f docker-compose.prod.yml up -d --no-deps dreamer-worker`
   (the worker makes the calls; the API needs no restart).
5. After recovery: dreams that failed during the outage stay failed until the user taps
   "Try again" (`POST /v1/dreams/:id/retry`). Retrying their failed jobs with the CLI does
   nothing - a failed dream is not re-interpreted by an old job.

Images and voice-overs fail the same way (kie.ai tasks). A failed image or voice-over shows
its fallback (no picture / system voice); both can be asked again from the app.

## A queue is stuck

**Symptoms**: dreams stay on the Analysis screen; `queues.js` shows `waiting` growing and
`oldestWaitingSec` in minutes; or the alert "Queue X: N of M jobs failed".

1. Is the worker alive? `docker ps` - `dreamer-prod-worker` `Up`, not `Restarting`.
   Not running or restarting: `docker logs --tail 100 dreamer-prod-worker` for the reason
   (a missing env value, Redis or Postgres unreachable), fix it, then
   `... up -d --no-deps dreamer-worker` (command in the LLM section). Jobs wait in Redis and
   run when it is back - nothing is lost.
2. Worker up but nothing moves: is a queue paused (`paused: true` in `queues.js`)? Is Redis
   full? `docker exec dreamer-prod-redis redis-cli INFO memory | grep -E 'used_memory_human|maxmemory'`
   and `docker logs dreamer-prod-redis | tail` - with `noeviction`, a full Redis refuses writes
   (OOM errors in the API and worker logs). Free the host's memory or raise the container's.
3. Jobs failing: `docker exec dreamer-prod-worker node dist/cli/queues.js failed <queue>` - the
   job ids and the first line of each failure (never job data).
   - A provider or network error that has passed: `... queues.js retry <queue>`.
   - Jobs for things that no longer exist, or a bug: fix first; then `retry` or drop them
     with `... queues.js clean <queue>`.
4. One queue slow but healthy (a burst): raise its concurrency without a release -
   `QUEUE_CONCURRENCY_INTERPRET=80` (or `_DREAM_IMAGE`, `_TTS`, ...) in `.env`, restart the worker.

## RevenueCat webhooks are not arriving

**Symptoms**: a user paid but the app still shows the paywall; `GET /v1/subscription` says not
premium; no new rows in Admin -> RevenueCatEvent for the last hours while sales happen.

1. RevenueCat dashboard -> Project -> Integrations -> Webhooks -> recent deliveries: status codes.
   - `401`: the `Authorization` value in RevenueCat differs from `REVENUECAT_WEBHOOK_AUTH` in
     `.env` (someone rotated one side). Make them equal; restart the API.
   - `403` / a challenge page: Cloudflare is proxying `api.<domain>` - the record must be DNS
     only (grey cloud).
   - timeouts / `5xx`: `grep revenuecat /var/log/nginx/dreamer-prod.access.log | tail`, and the
     API logs; is the API healthy?
2. Users are not locked out meanwhile if `REVENUECAT_API_KEY` (API v2) is set: when the stored
   state says "not premium", the API asks RevenueCat directly (cached 60 s).
3. After the fix, resend the missed events from the RevenueCat dashboard. Stored events are
   keyed by event id and an older event never overwrites a newer state, so resending is safe.

## The disk is full

**Symptoms**: Postgres errors (`could not extend file`, `No space left on device`), failing
deploys or backups, `/health` 503.

1. `df -h /`, then what grew: `docker system df`, `du -sh /srv/dreamer/*/backups`,
   `du -sh /var/lib/docker/volumes/dreamer-* 2>/dev/null`.
2. Safe to remove, ours only:
   - old images: `docker images dreamer-api` - keep the running one (`cat /srv/dreamer/prod/current-tag`)
     and the previous; `docker rmi dreamer-api:<old tag>`;
   - build cache: `docker builder prune -f` (the next deploy builds slower);
   - backups beyond 14 days (the cron removes them; check it runs).
     Never `docker system prune --volumes` or anything touching Creogen's or ViralCut's containers,
     images or volumes - the server is shared.
3. Container logs are capped (json-file, 5 x 20 MB per container); nginx logs rotate with
   logrotate - check `/var/log/nginx` if they did not.
4. Redis's append-only file grows between rewrites: `docker exec dreamer-prod-redis redis-cli BGREWRITEAOF`.
5. After freeing space: `/health` again; Postgres recovers on its own once it can write.

## Restoring the database from a backup

When data is lost or corrupted (a bad migration, a mistaken delete) - not for an outage that
resolves itself. Decided by Tony; the users lose whatever they did after the dump.

1. Find the dump: `ls -lt /srv/dreamer/prod/backups/ | head` (nightly, 14 days); older ones are
   the encrypted copies in the R2 backup bucket (`<stage>/<name>.dump.enc`).
2. Check it first, without touching anything live:
   `/srv/dreamer/prod/src/deploy/restore.sh prod <file> --keep` - restores into
   `dreamer_restore_check`, prints row counts next to the live ones; look at the rows you need.
3. Replace: `/srv/dreamer/prod/src/deploy/restore.sh prod <file> --replace` - stops the API,
   worker and PgBouncer, keeps the current database as `dreamer_before_restore_<time>`, restores,
   starts everything. A failed restore puts the previous database back by itself.
4. After: `/health`; the admin shows the restored data; jobs in Redis for dreams that no longer
   exist end quietly. Drop the kept database when all is well:
   `docker exec dreamer-prod-postgres psql -U <user> -d postgres -c 'DROP DATABASE dreamer_before_restore_<time>'`.

Measured time: under a minute at 200k dreams (docs/deployment.md, Backups).

## The API is down or answering 5xx

1. `/health` 503 names the dependency: `database` (Postgres or PgBouncer container), `redis`.
   `docker ps` and `docker logs --tail 50` of that container.
2. Right after a deploy: the deploy rolls back by itself when `/health` fails. If the new release
   is healthy but wrong, go back to the previous image:
   `cd /srv/dreamer/prod/src && STAGE=prod DREAMER_ENV_FILE=../.env IMAGE_TAG=<previous tag> API_PORT=3100 docker compose -p dreamer-prod -f docker-compose.prod.yml up -d --no-deps dreamer-api dreamer-worker`
   (tags: `tail /srv/dreamer/prod/deploys.log`). The schema stays; migrations are backward
   compatible by rule.
3. 5xx on one route only: the API log lines at level 50 have the route and the request id;
   the response to the user never says more than `INTERNAL_ERROR`.

## A personal data breach

docs/security.md, "Incident runbook: a personal data breach".

## Drill log

Drills run from this page, with its commands. Staging drills follow once staging is up.

**2026-09-25, local (api and worker as separate processes, dev Postgres and Redis) - failed jobs
pile up.** `queues.js` showed 43 failed `tts` jobs; `queues.js failed tts` gave their ids but
an empty reason - the CLI took the first line, and Prisma's messages start with a blank one
(fixed: the first non-empty line). The reason then read "No record was found": voice-over jobs
of dreams deleted before the job ran (load-test accounts). That was a bug - the job retried three
times and landed in failed, which at scale trips the queue alert; fixed, a deleted dream now ends
the job quietly (test in `dream-audio.e2e.spec.ts`). The 43 orphans were dropped with
`queues.js clean tts`.

**2026-09-25, local - the worker is down while a dream is told.** The API alone was running; a
dream was told and after 20 s was still `analyzing`, step 0 - the symptom a user sees. `queues.js`:
`interpret` waiting 1, oldest 20 s, worker absent. Starting the worker (the runbook's `up -d
--no-deps dreamer-worker` on a server): the dream was `ready` 2 s later, the queue empty, nothing
lost. Time to diagnose with this page: under a minute.
