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
