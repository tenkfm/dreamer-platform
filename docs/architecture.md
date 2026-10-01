# Architecture

How the backend is put together and why. Module-level detail lives next to each module:
docs/ai.md (interpretation, images, voice, share card), docs/subscriptions.md, docs/push.md,
docs/library.md, docs/security.md, docs/observability.md, docs/deployment.md.

## Processes

One Docker image, two processes (docs/deployment.md):

- **api** (`src/main.ts`, `RUN_WORKERS=false`) - HTTP only: validates, reads, writes and
  enqueues. It never waits on a model; the one exception is the server speech-to-text fallback,
  which the app waits on by design (up to 25 s).
- **worker** (`src/worker.ts`, `RUN_WORKERS=true`) - every queue, the scheduled jobs (retention,
  health check) and the headless browser for share cards. Exactly one.

Both talk to Postgres (through PgBouncer), Redis (queues, rate limits, caches, the event
channel of a dream) and R2. Locally one `pnpm dev:api` process does both.

```mermaid
flowchart LR
  iOS[iOS app] -- HTTPS --> nginx[edge nginx] --> api
  RC[RevenueCat] -- webhook --> nginx
  KIE[kie.ai] -- callback --> nginx
  api -- enqueue --> redis[(Redis: BullMQ, limits, pub/sub)]
  worker -- consume --> redis
  worker -- publish events --> redis -- SSE --> api
  api & worker --> pgb[PgBouncer] --> pg[(Postgres)]
  worker -- LLM, image, voice, STT --> KIE
  worker -- fallback LLM --> G[Google AI Studio]
  worker -- push --> APNs
  api & worker -- files --> R2[(Cloudflare R2)]
  api & worker -- events --> PH[PostHog]
```

## Modules (`apps/api/src`)

| Module                                                                   | Holds                                                                                      |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `auth`, `users`, `account`                                               | Sign in (Apple, email link), tokens, `/v1/me`, deletion and export, the retention sweep    |
| `dreams`                                                                 | Create (idempotent by `clientId`), journal and search, notes, status, the SSE event stream |
| `interpretation`                                                         | The `interpret` job: context, the LLM call with fallback, saving, follow-up jobs           |
| `ai`                                                                     | LLM providers, the kie.ai client and task table, prompts, usage and cost, limits, eval     |
| `images`, `voice`, `share`, `recordings`                                 | Dream image, voice-over, share card, server speech-to-text                                 |
| `insights`, `library`                                                    | Week strip, morning insight, month summary; the symbol library                             |
| `subscriptions`                                                          | RevenueCat webhook and state, `@RequiresPremium`, the paywall variants                     |
| `push`                                                                   | Device tokens, APNs sender, event pushes                                                   |
| `analytics`, `acquisition`, `monitoring`                                 | PostHog, ad spend and the Gate 1 report, the health check and alerts                       |
| `admin`                                                                  | AdminJS at `/admin` (read-only, content scrubbed, audited text views)                      |
| `attest`                                                                 | App Attest keys and assertions (`@Attested`)                                               |
| `queue`, `storage`, `redis`, `prisma`, `email`, `crypto`, `integrations` | Infrastructure adapters, each with a local or mock implementation                          |
| `common`, `config`, `logging`, `health`, `contract`                      | Guards, filter, pipes, env schema, logs, `/health`, the OpenAPI source                     |

Global guards, in order: throttle per IP -> `JwtAuthGuard` (every route closed unless `@Public()`)
-> `@UserRateLimit` -> `@Attested` -> `@RequiresPremium`.

## The life of a dream

```mermaid
sequenceDiagram
  participant App
  participant API
  participant Worker
  participant LLM as kie.ai / Gemini
  App->>API: POST /v1/dreams {clientId, text, details}
  API->>API: encrypt text, index search, status analyzing
  API-->>Worker: interpret job (id interpret.<dream>.1)
  API-->>App: 201 {id, status: analyzing}
  App->>API: GET /v1/dreams/:id/events (SSE)
  Worker->>LLM: main lens, streamed
  Worker-->>App: step 0..4, text deltas (Redis pub/sub -> SSE)
  Worker->>LLM: full structured interpretation (fallback on failure)
  Worker->>Worker: save, symbols, reindex, status ready
  Worker-->>App: ready
  Worker-->>Worker: dream-image, tts (main lens), push interpretation_ready
  Worker->>LLM: kie.ai image task
  LLM-->>API: callback -> kie-poll job (or polling)
  Worker->>Worker: file to R2, push image_ready
```

A crisis-flagged dream gets no image and no voice-over (the app shows the support screen). A
dream that fails ends `failed` with `errorCode` (`PROVIDER_UNAVAILABLE` or `DREAM_FAILED`), and
`POST /v1/dreams/:id/retry` enqueues it again.

## Queues (BullMQ, `src/queue/queue.constants.ts`)

| Queue         | Jobs                                                                            | Attempts, backoff       | Concurrency |
| ------------- | ------------------------------------------------------------------------------- | ----------------------- | ----------- |
| `interpret`   | `interpret` a dream                                                             | 2, fixed 1 s            | 50          |
| `dream-image` | `generate`, `regenerate`, `kie-poll`                                            | 3, exponential from 2 s | 10          |
| `tts`         | `lens` voice-over, `kie-poll`                                                   | 3, exponential from 2 s | 10          |
| `share-card`  | render the 9:16 card                                                            | 3, exponential from 2 s | 2           |
| `push`        | `interpretation_ready`, `image_ready`                                           | 5, exponential from 5 s | 20          |
| `cleanup`     | `account-deletion` (10 attempts from 1 min), `delete-prefix`, daily `retention` | 1                       | 1           |
| `monitor`     | the health check every 5 min                                                    | 1                       | 1           |

- **Job ids are deterministic** (`jobId('image', dream, 1)`, dot-separated - BullMQ refuses `:`),
  so a double click, a retried request or a repeated callback never runs a job twice.
- **Every handler is idempotent**: it re-reads the row and does nothing if the work is done.
  A provider task is finished exactly once under a Redis lock, whether the callback or the
  poll gets there first (`KieTasksService`).
- `QUEUE_CONCURRENCY_<QUEUE>` overrides a concurrency without a release. Failed jobs stay a
  week, completed ones an hour. On shutdown running jobs get 25 s to finish.

## Decisions and why

- **SSE for the Analysis screen, with polling as the floor.** The screen needs one-way updates
  (steps, streamed text) for about 10 seconds. SSE works through nginx and on iOS without a
  WebSocket stack, reconnects by itself and its first message is a snapshot, so a late or
  reconnecting client never misses the end. The worker publishes to a Redis channel per dream,
  so any API instance can serve the stream. `GET /v1/dreams/:id/status` is the fallback.
- **Exactly one worker.** Scheduled jobs (retention, health check) would run once per worker,
  and the provider concurrency limits are per process. One worker with high concurrency does
  the work: the jobs wait on providers, not on CPU (BE-11.3: 50 interpretations at once).
- **The API never waits on a model.** A slow provider fills the queue, not the HTTP workers;
  the queue retries, falls back and survives a restart.
- **PgBouncer in transaction mode.** The API and worker open many short connections; Postgres
  keeps a small fixed pool. Prisma runs with `pgbouncer=true`; migrations go straight to
  Postgres (`DIRECT_URL`).
- **Encryption in the application, search index in the clear.** Dream texts and notes are
  AES-256-GCM in the database, so a dump, a backup or the admin shows ciphertext; the search
  vector keeps stemmed words so journal search works (docs/security.md, "Search decision").
- **One kie.ai client, models from env.** Every image, voice and (primary) LLM call goes
  through one client with one task table and one usage table: switching a model is a config
  change, and cost is known per call, user and day.
- **The contract is generated from the zod schemas** in `packages/shared`, which the API
  validates with - `openapi.yaml` cannot drift from the code (CI checks it).
- **Rules shared with the web app live in `packages/shared`**: one implementation of pricing,
  access and insights, tested once.
- **Postgres and Redis are ours, on the server, per stage**: no shared state with Creogen or
  between staging and prod; everything is named `dreamer-<stage>-*`.

## Data model

Source of truth: `apps/api/prisma/schema.prisma`. PostgreSQL 16 behind PgBouncer (transaction
pooling): the app connects through `DATABASE_URL` (`?pgbouncer=true`), migrations through
`DIRECT_URL`.

```mermaid
erDiagram
  User ||--o{ AuthIdentity : "signs in with"
  User ||--o{ RefreshToken : "holds"
  User ||--o| Profile : "has"
  User ||--o{ Dream : "tells"
  User ||--o| Subscription : "pays with"
  User ||--o{ DeviceToken : "receives push on"
  User |o--o{ AiUsage : "costs"
  Dream ||--o| Interpretation : "is read as"
  Dream ||--o{ DreamSymbol : "contains"
  Dream ||--o{ DreamImage : "is pictured by"
  Dream ||--o{ DreamAudio : "is voiced by"
  Dream |o--o{ AiUsage : "costs"
  User ||--o{ RevenueCatEvent : "billing history"
  User ||--o{ KieTask : "provider tasks"
  Dream |o--o{ KieTask : "image, voice"
  User ||--o{ AppAttestKey : "attested devices"
```

Not tied to a user: `MagicLinkToken` (by email hash), `LibrarySymbol` (the symbol library),
`AdSpend` (acquisition cost per day and channel), `AdminAuditLog` (who viewed what in the
admin), `AccountDeletion` (hash of the deleted id and the cleanup steps).

Rules that hold across the model:

- **Enum values are the API values** (`psychology`, `dreamBook`, `anxiety`, `ready`), identical to
  the iOS models - a row is already a valid DTO value, there is no mapping layer.
- **Everything personal cascades from `User`.** Deleting the account is one `DELETE FROM users`;
  R2 files are removed by the account-deletion job (BE-02.5). `AiUsage` survives with `userId` set
  to null: cost history is aggregate, not personal.
- **Secrets are stored as hashes or encrypted**, never in the clear: magic-link and refresh tokens
  as SHA-256 hashes, the Apple refresh token and dream texts/notes encrypted (BE-10.2).

### Tables

| Model            | Purpose                              | Notable fields                                                                                                                                                                    |
| ---------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`           | The account                          | `email` (lower-cased, nullable for Apple "hide my email"), `abVariant` (free-interpretation A/B), `freeInterpretationsUsed`                                                       |
| `AuthIdentity`   | One way to sign in                   | `provider` apple/email, `subject` (Apple `sub` or email), unique per provider; `appleRefreshTokenEnc` to revoke the Apple grant on deletion                                       |
| `MagicLinkToken` | Single-use email sign-in link        | only `tokenHash` is stored; `expiresAt`, `usedAt`                                                                                                                                 |
| `RefreshToken`   | Rotating refresh token               | `familyId` - reusing a rotated token revokes the whole family; `replacedById`                                                                                                     |
| `Profile`        | Quiz answers and settings            | `goal`, `preferredLens` (main lens), `reminderEnabled`, `reminderTime` "HH:MM" local, `timezone` (IANA)                                                                           |
| `Dream`          | A told dream                         | `clientId` unique per user (idempotent create), `text`, `emotions[]`, `recurrence`, `someoneSpecific`, `status` analyzing/ready/failed, `analysisStep` 0..4, `errorCode`, `notes` |
| `Interpretation` | The LLM result, one per dream        | `content` JSON (lenses, forYou, imagePrompt) validated by the zod schema of `schemaVersion`; `promptVersion`, `provider`, `model`, `safetyFlag`, `latencyMs`                      |
| `DreamSymbol`    | Key symbols of a dream (3)           | `name`, `meaning`, `icon` (glyph id), `keyword` (normalized noun, indexed - pattern insights)                                                                                     |
| `DreamImage`     | One generation of the image          | `version` (regeneration adds one; the latest ready is shown), `providerTaskId` (kie.ai callback key), `r2Key`, size                                                               |
| `DreamAudio`     | Voice-over of one lens               | unique per dream+lens, `textHash` (a changed text never reuses stale audio), `durationSec`, `wordTimings`                                                                         |
| `Subscription`   | Mirror of the RevenueCat entitlement | `status`, `plan`, `store`, `expiresAt`, `willRenew`, `lastEventAt` (an older webhook never overwrites a newer state)                                                              |
| `DeviceToken`    | APNs token                           | unique `token`, `environment` sandbox/production, `invalidatedAt` after APNs rejects it                                                                                           |
| `AiUsage`        | One provider call                    | `kind` (interpret/image/tts/stt/...), `provider`, `model`, tokens/credits, `costUsd`, `latencyMs`, `success` - drives per-user limits and the daily cost report                   |

Indexes: dreams by `(userId, createdAt desc)` for the journal; symbols by `keyword` for patterns;
`AiUsage` by `(userId, kind, createdAt)` for the per-user daily limits and by `createdAt` for reports.

## Authentication

- **Sign in with Apple** (`POST /v1/auth/apple`): the identity token is verified against Apple's JWKS
  (issuer, audience = bundle id, expiry, nonce). The account key is Apple's `sub`; a verified email
  that already belongs to an account links to it. With the SIWA key configured, the authorization
  code is exchanged for Apple's refresh token, stored encrypted - needed to revoke the grant later.
- **Sign in with Google** (`POST /v1/auth/google`): the ID token is verified against Google's JWKS
  (issuers `accounts.google.com`, audience = one of `GOOGLE_SIGNIN_CLIENT_IDS`, expiry, nonce when
  sent). The account key is Google's `sub`; a verified email links to an existing account.
  Nothing is stored to revoke: we keep no Google tokens.
- **Email link** (`/v1/auth/email/request` -> `/verify`): single-use token, 15 minutes, stored as a
  hash; 5 emails/hour per address and per IP. The link is a universal link into the app
  (`apple-app-site-association` is served by the API). An unknown address becomes an account only
  when the link is opened.
- **Tokens**: access JWT (HS256, 15 min) + opaque refresh token (365 days from its last use,
  hashed, rotated on every use). A rotated token sent again within 60 s is a retry and gets a new
  pair; later reuse revokes the whole family. `JwtAuthGuard` is global: every route is
  closed unless `@Public()`, and a deleted account's access token stops working at once.

## Account deletion

`DELETE /v1/me` writes a journal row (hash of the id only), deletes the user - every personal row
cascades - and enqueues `cleanup/account-deletion`. The worker, retried up to 10 times, removes
the user's R2 prefix (`users/<id>/`), revokes the Apple grant, deletes the RevenueCat subscriber and
the PostHog person, recording each step; finished steps are never repeated. `AiUsage` is kept with
`userId = null`. The App Store subscription is cancelled by the user in iOS settings - the app says
so before deleting.

## Storage

Cloudflare R2 through the S3 API. Every user-owned object lives under `users/<userId>/`
(`storageKeys` in `src/storage/object-storage.ts`). Without R2 credentials, development uses
`apps/api/.storage` served at `/v1/dev/media/*` (never mounted in production); tests use memory.

## Journal and search (BE-05.2)

`GET /v1/dreams?cursor&emotion&q&limit` - keyset pagination on `(createdAt, id)` (the cursor is
that pair, base64url), so a dream told while the user scrolls never shifts or repeats a page.

Search uses `dreams.search`, a `tsvector` with a GIN index. It is not a generated column:
the interpretation lives in `interpretations` / `dream_symbols`, so the SQL function
`dream_search_vector(id, plain_text)` builds it (the text is passed in by the API, since the
column itself is encrypted) - title and symbols weight A,
the dream's text B, the interpretation's lenses and "For you" C, English stemming - and
`reindexDream()` runs it when the dream is created and inside the transaction that saves its
interpretation. The search box becomes a prefix `tsquery` of its words (letters and digits
only, at most 8, all required); `ts_headline` over the text makes the `snippet`.

Measured in `test/journal.e2e.spec.ts`: a search over 1000 dreams of one user answers in well
under 300 ms (the whole HTTP request, local Postgres).

The search vector holds the dream's words (stemmed) in the clear while `text` is encrypted -
the decision is in docs/security.md. Snippets are cut by the API from the decrypted text.

## Insights (BE-05.4)

`GET /v1/insights/week` (Home strip), `/morning` (Home: "Stairs appeared in 3 of your dreams this
week.", JSON `null` without a pattern), `/month?month=YYYY-MM` (Journal card, default the
current month, a future one is 400).

- Rules in `@dreamer/shared` (`insight-rules.ts`, `calendar.ts`), in the user's time zone
  (`profiles.timezone`): Monday-first weeks, a symbol counts once per dream, a morning insight
  needs 2+ dreams of the week, ties go to the symbol seen most recently. A test keeps them in
  agreement with the web demo's rules (`@dreamer/shared/web`).
- Symbols are counted by a canonical keyword (`canonicalSymbol`: lower case, aliases such as
  staircase -> stairs), applied when the interpretation is saved and again when counting.
- Cached in Redis for up to an hour under a key with a per-user version, the zone and the
  user's current day. A new, interpreted or deleted dream bumps the version
  (`InsightsService.invalidate`), so a stale answer is never served; a cached answer takes a
  few milliseconds.

## Recordings: the server STT fallback (BE-05.5)

On-device recognition is the normal path; the server only transcribes when it gave no text.

1. `POST /v1/recordings/upload-url` `{ contentType, sizeBytes }` - a presigned PUT into
   `recordings/<user>/<id>.<ext>` for 10 minutes, the length part of the signature
   (at most 20 MB; `RECORDING_LIMITS`).
2. `POST /v1/recordings/:id/transcribe` - the STT model (`STT_MODEL`, a kie.ai task) reads the
   file through a 5-minute signed GET (never the public media domain), the request waits for
   the text (up to 25 s), and the file is deleted right after, success or not. Billed in
   `ai_usage` as `stt`; 20 per user and day.
3. The app creates the dream with the text and `recordingId` (`viaStt` in analytics).

Audio is never kept. A file uploaded but never transcribed is removed by an R2 lifecycle rule
on the `recordings/` prefix (1 day; outside `users/` because R2 rules match a prefix only) and
with the account.
