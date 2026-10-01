# Dreamer platform

**Dreamer**: tell a dream by voice right after waking up, get a personal interpretation in your
chosen lens (psychology, spiritual, esoteric), the symbols behind it, an image of the dream and a
voice-over. The iOS app is the product; this repo is its backend and the web app.

| Package           | What                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `apps/api`        | NestJS 11 API + BullMQ worker (one image, `RUN_WORKERS`), Prisma 6 on Postgres 16, Redis 7   |
| `apps/web`        | React 19 + Vite web app built from the design handoff (Phase 2 web2app runs on the same API) |
| `apps/site`       | Astro static marketing site for dreamerapp.io: landing, the science, SEO articles            |
| `packages/shared` | zod schemas and rules both sides use: DTOs, error codes, pricing, access, insights, library  |
| `openapi.yaml`    | The API contract for iOS, generated from the zod schemas (CI fails when it drifts from code) |
| `deploy/`         | Production: nginx template, deploy and rollback, backups and restore, server setup           |

## Requirements

- Node 22 (`>=20.11` works), pnpm 10 through corepack (`corepack enable`)
- Docker (Postgres, PgBouncer, Redis locally; Chromium for share cards comes with Playwright or
  your Chrome - see `CHROMIUM_PATH`)
- `openssl` (for `pnpm setup:env`)

No provider keys are needed to run everything locally: without a key the LLM, image, voice, STT,
email, push, RevenueCat and PostHog clients run on mocks and say so in the log.

## Quick start - the API (about 10 minutes, most of it `pnpm install`)

```bash
corepack enable
pnpm install
pnpm setup:env        # .env from .env.example with generated local secrets (never printed)
pnpm infra:up         # Postgres 57432, PgBouncer 57433, Redis 57379
pnpm db:migrate       # applies prisma/migrations
pnpm db:seed          # Anna (trial) with 5 dreams in every lens; idempotent
pnpm dev:api          # http://localhost:3100 - API and worker in one process
```

Check it:

```bash
curl localhost:3100/health                     # {"status":"ok",...,"services":{"database":"up","redis":"up"}}
pnpm --filter @dreamer/api e2e:journey         # sign in -> dream -> interpretation -> image -> ... -> delete, ~5 s
```

Sign in by email locally: `POST /v1/auth/email/request` writes the email to `apps/api/.outbox/`;
the link's `token` goes to `POST /v1/auth/email/verify`. The admin is at
http://localhost:3100/admin (`ADMIN_BASIC_AUTH_*` from your `.env`). The contract:
`openapi.yaml`, or a mock server of it on :4010 with `pnpm mock:api`.

## Quick start - the web app

```bash
pnpm dev:web          # http://localhost:5183, in-browser mock backend
```

`/?mock=subscribed` starts signed in, `/?mock=reset` as a fresh visitor, `/dev/ui` shows the design
system. `VITE_DATA_SOURCE=http` points it at the API (`VITE_API_URL`).

## Commands

What they cost: **free** = local only; **slow** = minutes; **paid** = calls real providers with
real keys (does nothing useful without them).

| Command                                     | What                                                             | Cost           |
| ------------------------------------------- | ---------------------------------------------------------------- | -------------- |
| `pnpm lint` / `pnpm typecheck`              | ESLint (incl. architecture rules) / `tsc` everywhere             | free, ~20 s    |
| `pnpm test`                                 | Every package; the API suite uses `dreamer_test` + Redis db 1    | free, ~1.5 min |
| `pnpm --filter @dreamer/api test:coverage`  | The API suite with coverage thresholds (85%, 80% on key modules) | free, ~2 min   |
| `pnpm contract` / `contract:check`          | Regenerate `openapi.yaml` / fail if it is stale (CI)             | free           |
| `pnpm db:migrate` / `db:seed` / `db:studio` | Migrations (dev), seed data, Prisma Studio                       | free           |
| `pnpm --filter @dreamer/api db:reset`       | Drops the dev database - asks first                              | destructive    |
| `pnpm --filter @dreamer/api e2e:journey`    | The whole user journey against a running API + worker            | free (mocks)   |
| `pnpm --filter @dreamer/api smoke:edge`     | Read-only checks of a deployed stage from outside                | free           |
| `k6 run apps/api/load/*.js`                 | Load tests (docs/deployment.md)                                  | slow           |
| `pnpm eval --models=...`                    | Interpretation eval on reference dreams, CSV report              | **paid**, slow |
| `pnpm measure:stream`                       | Latency of the LLM stream                                        | **paid**       |
| `pnpm --filter @dreamer/api library:drafts` | LLM drafts of library texts                                      | **paid**       |
| `pnpm ai:cost`                              | AI spend per user and day from `ai_usage`                        | free           |
| `pnpm scan:secrets`                         | gitleaks over history and tree                                   | free           |

## Repository

```
apps/api/src/        one folder per module: auth, users, account, dreams, interpretation, ai,
                     images, voice, share, recordings, insights, library, subscriptions, push,
                     analytics, monitoring, admin, attest, queue, storage, ...
apps/api/prisma/     schema, migrations, seeds
apps/api/prompts/    versioned prompts (interpret/v1.md, ...)
apps/api/test/       e2e suites against real Postgres and Redis
apps/api/scripts/    eval, measurements, e2e journey, smoke, one-off data jobs
apps/web/src/        feature-sliced: shared -> data -> entities -> features -> widgets -> pages -> app
packages/shared/     zod schemas + shared rules (built before anything else: pnpm build:shared)
deploy/              deploy.sh, remote-deploy.sh, backup.sh, restore.sh, nginx, crontab
docs/                see below
```

## Documentation

| Doc                                                                                                 | For                                                              |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [CLAUDE.md](CLAUDE.md)                                                                              | Standing rules for people and Claude Code - read first           |
| [docs/development.md](docs/development.md)                                                          | Local development, tests, the database, adding an endpoint       |
| [docs/architecture.md](docs/architecture.md)                                                        | Modules, data model, queues, the flow of a dream, decisions      |
| [docs/api.md](docs/api.md)                                                                          | The API for iOS: auth, errors, pagination, SSE, limits, webhooks |
| [docs/ai.md](docs/ai.md)                                                                            | Prompts, context, safety, eval, models, cost                     |
| [docs/security.md](docs/security.md)                                                                | Threat model, encryption, retention, App Attest, breach runbook  |
| [docs/deployment.md](docs/deployment.md)                                                            | Server, stages, deploy, rollback, backups                        |
| [docs/web-interpreter.md](docs/web-interpreter.md)                                                  | The free dream interpreter on the site: proxy, limits, safety    |
| [docs/site.md](docs/site.md)                                                                        | The marketing site: pages, SEO, adding articles                  |
| [docs/runbook.md](docs/runbook.md)                                                                  | Incidents: what to check and do                                  |
| [docs/production-checklist.md](docs/production-checklist.md)                                        | The gate before the first production deploy                      |
| subscriptions, voice, push, library, admin, analytics, observability, testing, gate1, tracking-plan | one module each                                                  |
