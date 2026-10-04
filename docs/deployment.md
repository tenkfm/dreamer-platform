# Deployment

Creogen's scheme on the shared Hetzner server: Docker Compose, the edge nginx in front,
Cloudflare DNS, R2 for files. One image; the API and the worker differ only in `RUN_WORKERS`.

**In short**: `deploy/deploy.sh staging` (or a push to `main`) builds the commit on the server,
migrates, swaps the containers and rolls back if `/health` fails; prod is the same behind
Tony's approval. Nightly backups, a weekly restore check. When something breaks: docs/runbook.md.
Before the first prod deploy: docs/production-checklist.md.

| Where on the server                               | What                                                            |
| ------------------------------------------------- | --------------------------------------------------------------- |
| `/srv/dreamer/<stage>/src`                        | the deployed tree (synced by `deploy.sh`, never edited by hand) |
| `/srv/dreamer/<stage>/.env`                       | the stage's secrets and settings, mode 600, never deployed over |
| `/srv/dreamer/<stage>/current-tag`, `deploys.log` | the running image and the history                               |
| `/srv/dreamer/<stage>/backups`                    | nightly dumps (14 days), `backup.log`, `restore-check.log`      |
| containers `dreamer-<stage>-*`                    | postgres, pgbouncer, redis, api, worker (and migrate, one-shot) |
| `/etc/nginx/sites-available/dreamer-<stage>.conf` | the edge site (rendered from `deploy/nginx`)                    |

## Secrets

- They live in `/srv/dreamer/<stage>/.env` on the server and in the password manager - nowhere
  else: not in the repo, the image, CI logs or chat. GitHub holds only the deploy key and host
  key (environment secrets). Names and meaning: `deploy/env.example`, `.env.example`.
- `deploy/check-env.sh` runs before every deploy: mode 600, required names set - names only in
  its output.
- Staging and prod never share a value.
- Rotating one (JWT secret, encryption key, webhook secrets, provider keys) without downtime:
  docs/security.md, "Rotating a key without downtime". After editing `.env`, restart what reads
  it: `... up -d --no-deps dreamer-api dreamer-worker` (docs/runbook.md has the full command).

## Staging on Railway (2026-09-25)

Staging runs on Railway for now (project `dreamer`, environment `staging`, workspace
SkillUnits_Projects); the Hetzner scheme below stays the plan for production.

| Service    | What                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| `api`      | the Dockerfile image, `SERVICE_ROLE=api`, `RUN_WORKERS=false`, `MIGRATE_ON_START=true`, healthcheck `/health` |
| `worker`   | the same image, `SERVICE_ROLE=worker`, `RUN_WORKERS=true`                                                     |
| `Postgres` | Railway PostgreSQL 18 (no PgBouncer - one API and one worker, `connection_limit=10`)                          |
| `Redis`    | Railway Redis; the URL carries `?family=0` (the private network is IPv6)                                      |
| bucket     | `dreamer-media-staging` (S3-compatible, private) - the `R2_*` variables; media URLs are presigned             |

- URL: https://staging-api.dreamerapp.io - a Railway custom domain; in Cloudflare a DNS-only CNAME
  to Railway's target (not proxied: webhooks, the event stream and client IPs) and Railway's
  `_railway-verify` TXT; Let's Encrypt certificate issued and renewed by Railway. `APP_URL`,
  `APP_LINK_BASE_URL` and the kie.ai callback point there; the `*.up.railway.app` domain answers too.
- R2 (Cloudflare account): `dreamer-prod` (EEUR) waits for production; staging keeps its media in
  the Railway bucket.
- Deploy: `railway up -s api -e staging --ci`, then the same for `worker` (one build each).
  Migrations run when the API starts (`dist/start.js`); if they fail the new API does not
  start and Railway keeps the previous one.
- Variables: set on both services (secrets generated once and shared, provider keys as given);
  read them in the Railway dashboard, never in logs or chat.
- Checked: `/health` with the database and Redis up, all 12 migrations applied, the worker
  consuming its 7 queues, `smoke:edge` 9 of 10 (AASA waits for `APPLE_TEAM_ID`).
- `deploy.yml`: a push to `main` runs CI, then `railway up` for `api` and `worker` (secret
  `RAILWAY_TOKEN`, a project token of the staging environment) and `smoke:edge` against `API_URL`.
  Production: see "Production on Railway" below.
- The library: `SEED_LIBRARY_ON_START=true` on `api` adds missing symbols after the migrations
  (60 on the first start; the admin's edits are never overwritten). `=overwrite` also rewrites
  the existing ones - set it for one deploy after the texts change, then back to `true`.
- Models: LLM `gemini-3-6-flash` through kie.ai's Gemini API, fallback `gemini-3.6-flash` on
  Google AI Studio, images `gpt-image-2-text-to-image`, voice ElevenLabs directly (Sarah).
  `APP_ATTEST_ROOT_CA` holds Apple's App Attestation root (from apple.com, valid to 2045).
- Apple: bundle id `com.braincode.dreamer.io` (registered through the App Store Connect API with
  Sign in with Apple, Push, Associated Domains, In-App Purchase), team `LDX2G6X7Y2`;
  `APPLE_BUNDLE_ID` and `APPLE_TEAM_ID` set - the AASA file answers, `smoke:edge` 10 of 10.
- One Apple key (`9JN24UC6FY`, APNs + Sign in with Apple) as `APNS_*` and `APPLE_SIWA_*` on both
  services, `APNS_ENV=sandbox`; checked against Apple (APNs: BadDeviceToken for a made-up token,
  i.e. authenticated; the token endpoint: invalid_grant for a made-up code, i.e. the client secret is
  accepted). The key file lives outside the repo (`~/.appstoreconnect/private_keys/`).
- Premium for a test account until RevenueCat is connected:
  `railway run -s api -e staging -- pnpm --filter @dreamer/api staging:grant-premium --user <id> [--days 30] [--revoke]`.

## Production on Railway (2026-10-04)

The Railway environment **`prod`** (project `dreamer`, region europe-west4) mirrors staging: `api`,
`worker`, `site`, `Postgres` 18 and `Redis` 8.2 with their own volumes. It was created as a copy
of staging without deploys, so the settings match; what differs:

- **Secrets of its own**, none shared with staging: `JWT_SECRET`, `ENCRYPTION_KEY`,
  `ADMIN_SESSION_SECRET`, `ADMIN_BASIC_AUTH_PASSWORD`, `KIE_CALLBACK_SECRET`,
  `REVENUECAT_WEBHOOK_AUTH`, `WEB_PROXY_KEY` (api and site). `ENCRYPTION_KEY` must also live in
  the password manager - without it no dream in the database or a backup can be read.
- **URLs**: `APP_URL`, `APP_LINK_BASE_URL`, `KIE_CALLBACK_URL` on `https://api.dreamerapp.io`
  (CNAME to Railway, DNS only, like `staging-api`). The iOS production build needs this host and
  `applinks:api.dreamerapp.io`.
- **Files**: Cloudflare R2 bucket `dreamer-prod` (location EEUR) with a token for that bucket only
  (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`); music synced with `music:sync`, voice previews made
  by the worker.
- **Swagger off** (`API_DOCS_ENABLED=false`).
- The library: seeded on Tony's word (October 2026, the proofread texts) with `SEED_LIBRARY_ON_START`.

Deploying: GitHub Actions -> Deploy -> Run workflow, stage `production`, confirm
`deploy production` (required reviewers need a paid GitHub plan; the GitHub environment
`production` deploys from `main` only and holds the Railway token for `prod`). The empty Railway
environment `production` is a leftover - `prod` is the one in use.

The site `dreamerapp.io` and `www` are on the prod `site` (moved on 2026-10-04, about a minute of
404 while Railway verified them); the staging site answers on its Railway domain only.

A custom domain on Railway needs two records in Cloudflare: the CNAME Railway names, and a TXT
record `_railway-verify.<host>` with the token from the domain's status (the API's
`customDomain.status.verificationToken` - the CLI and the create call do not show it). Without
the TXT record the certificate waits in "validating ownership" forever. `api.dreamerapp.io` is
DNS only; `dreamerapp.io` and `www` are proxied by Cloudflare (SSL mode Full).

A Railway environment copied from another with `skipInitialDeploys` gets neither its databases
started nor their volumes: start Postgres and Redis and attach their volumes
(`/var/lib/postgresql/data`, `/data`) before the first deploy of the API.

## The image and the stack (BE-12.1)

- `Dockerfile` (multi-stage): the build stage installs the API's dependency tree only (the web
  app's toolchain stays out), builds `@dreamer/shared` and the API, bundles AdminJS's frontend
  once (`scripts/bundle-admin.mjs`), then reinstalls production dependencies and regenerates
  the Prisma client. The runtime is `node:22-bookworm-slim` with openssl and Debian's Chromium
  (the share card), running as `node`, `NODE_ENV=production`, `ADMIN_JS_SKIP_BUNDLE=true`,
  `CHROMIUM_PATH=/usr/bin/chromium`, a `/health` HEALTHCHECK. About 1.5 GB: 690 MB of
  production dependencies, 350 MB of Chromium.
- `docker-compose.prod.yml` - per stage (`STAGE=staging|prod`): `dreamer-postgres`,
  `dreamer-pgbouncer` (transaction pooling), `dreamer-redis` (AOF, `noeviction` - it holds the
  queues), `dreamer-migrate` (`prisma migrate deploy`, once, and the API and the worker start
  only if it succeeds), `dreamer-api` (`RUN_WORKERS=false`, published on `127.0.0.1:API_PORT`
  only), `dreamer-worker` (`RUN_WORKERS=true`, exactly one). Containers, network and volumes are
  named `dreamer-<stage>-...`: nothing collides with Creogen, ViralCut or the other stage.
- The env file: `DREAMER_ENV_FILE`, on the server, mode 600 (`deploy/env.example` lists the
  names). The API refuses to start in production without `DIRECT_URL`, `ENCRYPTION_KEY`,
  `KIE_CALLBACK_SECRET`, `REVENUECAT_WEBHOOK_AUTH`, `ADMIN_SESSION_SECRET`.
- Checked locally (2026-09-25): the stack comes up from the image with `STAGE=localtest`;
  migrations applied, `/health` answers with the database (through PgBouncer) and Redis up, the
  worker consumes its queues, the admin serves its bundles, Chromium renders inside the worker as
  `node`.

```bash
docker build -t dreamer-api:<sha> .
STAGE=staging DREAMER_ENV_FILE=/srv/dreamer/staging/.env IMAGE_TAG=<sha> API_PORT=3110 \
  docker compose -f docker-compose.prod.yml up -d
```

## Environments: staging and prod (BE-12.2)

Two stages on the same server, side by side; they share nothing but the host and the edge nginx.

|                                   | staging                                | prod                               |
| --------------------------------- | -------------------------------------- | ---------------------------------- |
| API host                          | `staging-api.<domain>`                 | `api.<domain>`                     |
| `STAGE` / compose project         | `staging` / `dreamer-staging`          | `prod` / `dreamer-prod`            |
| `API_PORT` (127.0.0.1 only)       | 3110                                   | 3100                               |
| env file                          | `/srv/dreamer/staging/.env`            | `/srv/dreamer/prod/.env`           |
| R2 bucket                         | Railway bucket `dreamer-media-staging` | R2 `dreamer-prod` (EEUR)           |
| media host (`R2_PUBLIC_BASE_URL`) | `media-staging.<domain>`               | `media.<domain>`                   |
| RevenueCat / APNs                 | sandbox                                | production (`APNS_ENV=production`) |

`<domain>` is not chosen yet (blocker in PROGRESS.md) - nothing in the repo carries a guessed value.

### DNS and TLS (Cloudflare)

- `api.<domain>` and `staging-api.<domain>`: A/AAAA records to the server, **DNS only** (grey
  cloud), as Creogen's API. Webhooks from RevenueCat and kie.ai must not meet Cloudflare's bot
  checks, the event stream must not be buffered, and the API's per-IP limits read the client
  address from the edge nginx one hop away (`trust proxy = 1`).
- TLS on the edge nginx: Let's Encrypt, `certbot certonly --webroot -w /var/www/certbot -d <host>`,
  renewed by certbot's timer with `--deploy-hook "systemctl reload nginx"`.
- `media.<domain>` / `media-staging.<domain>`: R2 custom domains (proxied by Cloudflare - these are
  public, cacheable images and audio).

### Edge nginx

`deploy/nginx/dreamer-api.conf.template`, rendered per stage:

```bash
deploy/render-nginx.sh prod api.<domain> 3100 | sudo tee /etc/nginx/sites-available/dreamer-prod.conf
sudo ln -s /etc/nginx/sites-available/dreamer-prod.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

What it does: port 80 only answers ACME and redirects; 443 proxies to `127.0.0.1:<API_PORT>` with
keep-alive; request bodies up to 1 MB (audio goes to R2 by presigned URL, never through the API);
`/v1/dreams/:id/events` unbuffered with a 150 s read timeout (the API ends a stream at 120 s);
`/.well-known/apple-app-site-association` passes through to the API. The access log has its own
format with `$uri` instead of `$request`: query strings carry the sign-in token
(`/auth/verify?token=`) and search words (`?q=`), and neither may reach a log. The rendered
prod and staging files pass `nginx -t` together (checked in `nginx:1.27-alpine` with throwaway
certificates).

### R2

Per bucket (Cloudflare dashboard -> R2):

- a custom domain (above) for `R2_PUBLIC_BASE_URL`;
- an API token scoped to that bucket only, Object Read & Write -> `R2_ACCESS_KEY_ID`,
  `R2_SECRET_ACCESS_KEY`; `R2_ENDPOINT=https://<account id>.r2.cloudflarestorage.com`;
- a lifecycle rule "delete after 1 day" on the prefix `recordings/`: the API deletes a recording
  right after recognition, the rule removes one uploaded and never transcribed (recordings live
  outside `users/` for this - R2 rules match a prefix only);
- no CORS: the iOS app uploads with a presigned PUT, not a browser.

### The env file on the server

`/srv/dreamer/<stage>/.env`, owned by `dreamer-deploy`, mode 600, created once by hand from
`deploy/env.example` (values from the password manager, never pasted into chat or CI). The deploy
never writes it; it only checks it: `deploy/check-env.sh /srv/dreamer/<stage>/.env` fails on a
wrong mode or an empty required name and prints names only.

Per stage: `APP_URL` and `APP_LINK_BASE_URL` = `https://<api host>`,
`KIE_CALLBACK_URL=https://<api host>/v1/webhooks/kie`, and in RevenueCat the webhook
`https://<api host>/v1/webhooks/revenuecat` with the stage's `REVENUECAT_WEBHOOK_AUTH`.

### Universal links

The API serves `/.well-known/apple-app-site-association` from `APP_LINK_BASE_URL`'s host
(`<APPLE_TEAM_ID>.<APPLE_BUNDLE_ID>`, paths `/auth/verify*`), as JSON, without a redirect - Apple's
CDN fetches it over HTTPS and refuses redirects. It answers 404 until `APPLE_TEAM_ID` is set. The
iOS app's entitlement: `applinks:api.<domain>` (and `applinks:staging-api.<domain>` in the
staging build). Check after DNS: `curl -sI https://api.<domain>/.well-known/apple-app-site-association`
-> 200, `application/json`; and `https://app-site-association.cdn-apple.com/a/v1/api.<domain>`.

## Deploying (BE-12.3)

```bash
DEPLOY_HOST=<server> deploy/deploy.sh staging            # api and worker
DEPLOY_HOST=<server> deploy/deploy.sh staging --api      # only the API (or --worker)
DEPLOY_HOST=<server> deploy/deploy.sh prod --confirm-prod  # only after Tony's explicit yes
```

`deploy/deploy.sh` (laptop or CI) refuses a dirty tree - the image is tagged with the commit - then
rsyncs the tree (`.gitignore` as the filter: no `.env`, `node_modules` or build output) to
`/srv/dreamer/<stage>/src` as `dreamer-deploy`, and runs `deploy/remote-deploy.sh` there:

1. `check-env.sh` on `/srv/dreamer/<stage>/.env` (mode 600, required names);
2. `docker build -t dreamer-api:<sha>` - the running containers are untouched meanwhile;
3. Postgres, PgBouncer, Redis up (no-ops when running);
4. `dreamer-migrate` once - **a failed migration ends the deploy, nothing is restarted**;
5. the chosen services replaced (`up -d --no-deps`);
6. health: the API's `/health` (database and Redis up) within 90 s; the worker still running,
   without restarts, 20 s after the start;
7. on failure the previous image (`current-tag`) comes back and the deploy exits 1; on success
   `current-tag` and `deploys.log` are updated and old `dreamer-api` images pruned (the running
   one, the previous one and two more stay).

A lock (`flock`) keeps two deploys of one stage apart on the server; GitHub runs one deploy per
stage at a time.

Checked locally (2026-09-25) with a scratch `/srv` and stage `localtest`: first deploy 120 s
(cold build cache), a redeploy 36 s; a release whose API does not start rolled back to the
previous image in 7 s after the 30 s health window; a failing migration exited 1 with the API and
worker still on the previous image.

### Migrations and rollbacks

A rollback swaps the image only; the database keeps the new schema. So every migration must work
with the release before it: add columns and tables first, stop using them in one release, drop
them in a later one. A failed migration stays recorded in `_prisma_migrations` and blocks the next
deploy (P3009) until it is fixed and marked:

```bash
cd /srv/dreamer/<stage>/src
STAGE=<stage> DREAMER_ENV_FILE=../.env IMAGE_TAG=$(cat ../current-tag) \
  docker compose -p dreamer-<stage> -f docker-compose.prod.yml run --rm --no-deps dreamer-migrate \
  node node_modules/prisma/build/index.js migrate resolve --rolled-back <migration name>
```

(checked the same way: after `resolve --rolled-back`, the next deploy applied cleanly).

### The deploy user

`deploy/setup-server.sh <public key>` - once, as root, by Tony: `dreamer-deploy` with no password
and no sudo, SSH key only, in the `docker` group (root-equivalent on the host - the same trade as
Creogen's deploy user, so the private key lives only in GitHub's environment secrets), and
`/srv/dreamer/{staging,prod}/{src,backups}` plus an empty `.env` (mode 600).

### GitHub Actions

`.github/workflows/deploy.yml`: on push to `main`, CI (`ci.yml` through `workflow_call`) runs on
the merged commit, then **staging** deploys by itself and `/health` is checked from outside; then
**production** waits on the `production` environment's required reviewer (Tony) - that approval is
the yes a prod deploy needs. `workflow_dispatch` redeploys a commit to either stage, all or one
service. Per environment: secrets `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` (pinned host key, no
`ssh-keyscan` at deploy time), variables `DEPLOY_HOST`, `API_URL`. The workflow passes actionlint.

## Backups (BE-12.4)

`deploy/crontab` (installed for `dreamer-deploy` by `setup-server.sh`, UTC):

- **nightly** `deploy/backup.sh <stage>` - prod 03:15, staging 03:45: `pg_dump --format=custom`
  inside the stage's Postgres container, read back with `pg_restore --list` before it counts,
  `/srv/dreamer/<stage>/backups/dreamer-<stage>-<UTC time>.dump` (mode 600), **14 days** kept;
  then an encrypted copy (`openssl` AES-256, `BACKUP_PASSPHRASE`) to R2
  `<BACKUP_R2_BUCKET>/<stage>/` with a token scoped to that bucket (keys go to the `aws-cli`
  container through its environment, never its command line). Give the bucket a lifecycle rule
  (delete after 30 days). Dream texts and notes are already ciphertext inside the dump
  (`ENCRYPTION_KEY`); `ENCRYPTION_KEY` and `BACKUP_PASSPHRASE` live in the password manager too - a
  backup without them restores rows that nobody can read.
- **weekly** (Monday 04:30) `deploy/restore.sh prod latest`: last night's dump restored into a
  scratch database `dreamer_restore_check`, counted next to the live one, dropped.
- **alert**: every successful backup writes `backup:last` into the stage's Redis; the worker's
  health check (every 5 min) alerts when it is older than `ALERT_BACKUP_MAX_AGE_H` (26 on the
  servers, 0 = off) or missing - a cron that silently stopped is noticed within a day. The admin's
  health page shows the age.

### Restoring

```bash
deploy/restore.sh prod latest                       # check only: scratch database, counts, dropped
deploy/restore.sh prod backups/<file>.dump --keep   # keep dreamer_restore_check to look at rows
deploy/restore.sh prod <file>.dump.enc              # the R2 copy (download it first; decrypted with BACKUP_PASSPHRASE)
deploy/restore.sh prod <file> --replace             # the live database - prod only after Tony's yes
```

`--replace` asks for the stage name (or `RESTORE_CONFIRM=<stage>`), stops the API, worker and
PgBouncer, ends other sessions, renames the live database to `dreamer_before_restore_<time>` and
restores into a fresh `dreamer`. If `pg_restore` fails, the previous database is renamed back.
Whatever happens, the services are started again. After a replace, drop the kept database once
all is well. The data lost is everything since the dump: up to a day of dreams, less if it runs
right after a manual `backup.sh`.

### Measured (2026-09-25, locally, Docker Desktop on an M-series Mac)

A throwaway Postgres 16 with the real migrations and synthetic data - 20,000 users, 200,000 dreams
with interpretations, 242 MB on disk:

| step                                                                         | time    |
| ---------------------------------------------------------------------------- | ------- |
| `backup.sh` - dump 28 MB, verify, encrypt, upload (MinIO standing in for R2) | 8 s     |
| `restore.sh latest` - check into a scratch database                          | 9 s     |
| `restore.sh <file>.enc` - the R2 copy, decrypted and checked                 | 8 s     |
| `restore.sh --replace` - stop, restore, start                                | 17-18 s |

Also checked: with a session open on the database the replace still goes through; with a truncated
dump the previous database comes back and the services restart. **Restore time objective: under
a minute at this size**; expect it to grow roughly with the data (about 1 s per 25k dreams here).
To repeat on staging after BE-12.2: `deploy/backup.sh staging && deploy/restore.sh staging latest`.

## Smoke tests and the production gate (BE-12.5)

- `pnpm --filter @dreamer/api smoke:edge` (`SMOKE_BASE_URL`): read-only checks from outside -
  health, http -> https, HSTS, no `x-powered-by`, AASA as JSON without a redirect, both webhooks
  refusing strangers, private routes and the admin closed, a 2 MB body refused; with
  `SMOKE_ACCESS_TOKEN` + `SMOKE_DREAM_ID` also the Analysis event stream arriving unbuffered.
  Runs after every deploy in `deploy.yml`. It fails while `APPLE_TEAM_ID` is unset (AASA 404) -
  on purpose: email sign-in does not open the app without it.
- `pnpm --filter @dreamer/api e2e:journey` with `E2E_REFRESH_TOKEN` against staging: the whole
  journey with real providers (docs/testing.md).
- [production-checklist.md](production-checklist.md): what has to be true before the first prod
  deploy, and how each item is verified.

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
