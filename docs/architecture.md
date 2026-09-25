# Architecture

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
```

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
- **Email link** (`/v1/auth/email/request` -> `/verify`): single-use token, 15 minutes, stored as a
  hash; 5 emails/hour per address and per IP. The link is a universal link into the app
  (`apple-app-site-association` is served by the API). An unknown address becomes an account only
  when the link is opened.
- **Tokens**: access JWT (HS256, 15 min) + opaque refresh token (60 days, hashed, rotated on every
  use). Reuse of a rotated token revokes the whole family. `JwtAuthGuard` is global: every route is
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
`dream_search_vector(id)` (migration `dream_search`) builds it - title and symbols weight A,
the dream's text B, the interpretation's lenses and "For you" C, English stemming - and
`reindexDream()` runs it when the dream is created and inside the transaction that saves its
interpretation. The search box becomes a prefix `tsquery` of its words (letters and digits
only, at most 8, all required); `ts_headline` over the text makes the `snippet`.

Measured in `test/journal.e2e.spec.ts`: a search over 1000 dreams of one user answers in well
under 300 ms (the whole HTTP request, local Postgres).

Note for BE-10.2 (encryption at rest): the search vector holds the dream's words (stemmed) in
the clear. Encrypting `text` at the application level keeps search working only while this
column stays; the choice is recorded there.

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
