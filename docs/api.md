# The Dreamer API - guide for the iOS app

`openapi.yaml` is the contract: every endpoint, schema and example, generated from the zod
schemas the API validates with (so it cannot drift from the code - CI checks it). This page is
what the contract cannot say: how the pieces behave together.

- **Swagger UI**: `https://<api host>/docs` (staging: https://staging-api.dreamerapp.io/docs,
  locally http://localhost:3100/docs) - every endpoint with schemas and examples, "Try it out"
  against that server (Authorize with the access token). The document itself:
  `/docs/openapi.json`, `/docs/openapi.yaml` - feed either to swift-openapi-generator.
  On by default outside production; `API_DOCS_ENABLED=true` turns it on in production.
- Mock server of the contract: `pnpm mock:api` (Prism on :4010).

## Basics

- Base URL: `https://api.dreamerapp.io` (production), `https://staging-api.dreamerapp.io` (staging,
  sandbox purchases and APNs sandbox), `http://localhost:3100` locally. Everything is under
  `/v1`, except `/health` and the universal-link paths.
- JSON in and out, UTF-8, dates as ISO 8601 UTC (`2026-09-25T06:12:00.000Z`). Request bodies up
  to 1 MB; audio never goes through the API (see Recordings).
- **Versioning**: `info.version` of `openapi.yaml` is the contract version (semver). Additions
  (an endpoint, an optional field, a new error code) are a minor version and never break a
  decoder that ignores unknown keys - decode leniently. Since 1.4.0 the response schemas allow
  extra properties (no `additionalProperties: false`), so a client generated with
  swift-openapi-generator accepts a field added later; regenerate from 1.4.0 once. A breaking change is never made to
  `/v1`: it gets a new endpoint under `/v2`. Each contract version is a GitHub release
  (`contract-v<version>`) and a pull request into the iOS repo.
- Enum values are the same strings as the iOS models (`psychology`, `dreamBook`, `anxiety`, ...).

## Testing against staging

- Bundle id `com.braincode.dreamer.io`, team `LDX2G6X7Y2`. Capabilities: Sign in with Apple, Push
  Notifications, Associated Domains (`applinks:staging-api.dreamerapp.io` - the email link opens
  the app), In-App Purchase, App Attest.
- **Sign in**: email link (real emails from `signin@mail.dreamerapp.io`), Apple and Google
  (the iOS OAuth client is registered on the server) - Apple and Google not yet tried from a
  real device.
- **Premium**: the paywall is hard (a new account gets `402` on `POST /v1/dreams`). Buy in the
  sandbox (a sandbox tester from App Store Connect, RevenueCat's SDK with the iOS app's public
  key) - the webhook reaches staging. Without a purchase, send the backend your user id
  (`GET /v1/me` -> `id`) and premium is granted for 30 days.
- **Real models**: the main lens starts streaming in about 5 s, the whole interpretation in
  about 8 s, the image about a minute later, voice-overs in a few seconds. Server
  speech-to-text is off (`503 PROVIDER_UNAVAILABLE`): recognise speech on the device.
- **Push**: sent through APNs to the environment the device registered with:
  `environment: "sandbox"` from Xcode builds, `"production"` from TestFlight and the App Store.
- **App Attest**: `log` mode - assertions are checked and logged, a missing one is not refused.

## Authentication

Three ways in, one session model.

- **Sign in with Apple**: `POST /v1/auth/apple` with the identity token, the raw nonce and (once)
  the authorization code - the code lets the server revoke the Apple grant when the account is
  deleted, as App Review requires.
- **Email link**: `POST /v1/auth/email/request {email}` -> `202` always (whether or not the
  address has an account). The email holds a universal link `https://<api host>/auth/verify?token=...`;
  the app catches it and sends `POST /v1/auth/email/verify {token}`. Links live 15 minutes and
  work once (`AUTH_LINK_EXPIRED` otherwise). 5 emails an hour per address and per IP.

- **Google**: `POST /v1/auth/google {idToken, nonce?}` with the ID token from Google Sign-In
  (GIDSignIn). An account with the same verified email is linked instead of creating a second
  one. `503 PROVIDER_UNAVAILABLE` while Google sign-in is not configured on the server.

All three answer `{ accessToken, accessExpiresAt, refreshToken, refreshExpiresAt, user: { id, isNew } }`

- keep both tokens in the Keychain. `isNew` tells the app to send the quiz answers next
  (`PATCH /v1/me`).

- Send `Authorization: Bearer <accessToken>` on every private route. It lives 15 minutes.
- On `401 AUTH_INVALID_TOKEN` (expired): `POST /v1/auth/refresh {refreshToken}` -> a new pair.
  **The refresh token rotates on every use**: store the new one at once. It lives 365 days from
  its last use, so a user who opens the app at least once a year is never signed out. An old one
  sent again within 60 seconds is taken as a retry (the answer was lost, or two requests
  refreshed at once) and gets a fresh pair; later, it is treated as theft - the whole session
  family is revoked and the user signs in again. Still make refresh single-flight (one refresh in
  the air, other requests wait for it), and refresh when the app comes to the foreground with an
  access token close to expiry.
- Never drop the session on a network error or a 5xx from `/v1/auth/refresh` - keep the tokens
  and try again; only a `401` means signing in again.
- `401 AUTH_REQUIRED` after a refresh: the session is gone (revoked, or the account deleted) -
  back to sign-in.
- `POST /v1/auth/logout {refreshToken}` ends this device's session (the token and its family).

## Errors

Every failure has one shape; branch on `code`, never on `message` (it is for logs and may change):

```json
{ "error": { "code": "RATE_LIMITED", "message": "...", "details": { "retryAfterSec": 60 } } }
```

| Code                   | Status | What the app does                                                                    |
| ---------------------- | -----: | ------------------------------------------------------------------------------------ |
| `VALIDATION_FAILED`    |    400 | A bug or a stale client: `details.issues[]` lists `{ path, message }` per field      |
| `AUTH_REQUIRED`        |    401 | Sign in                                                                              |
| `AUTH_INVALID_TOKEN`   |    401 | Refresh, retry once                                                                  |
| `AUTH_LINK_EXPIRED`    |    401 | "This link has expired" - request a new one                                          |
| `PREMIUM_REQUIRED`     |    402 | Show the paywall                                                                     |
| `ATTESTATION_REQUIRED` |    403 | Re-register the App Attest key (see below), retry                                    |
| `NOT_FOUND`            |    404 | Gone (deleted on another device) - drop it locally                                   |
| `CONFLICT`             |    409 | The resource is not in a state for this (e.g. a card for a dream still analysing)    |
| `DREAM_FAILED`         |    422 | The interpretation failed - offer "Try again" (`POST /v1/dreams/:id/retry`)          |
| `RATE_LIMITED`         |    429 | Wait `Retry-After`; a daily AI limit says which and `resetAt` ("come back tomorrow") |
| `LIMIT_REACHED`        |    429 | A per-feature ceiling; same handling as above                                        |
| `BOT_CHECK_FAILED`     |    403 | Web interpreter only (the site): the Turnstile check failed - show it again          |
| `PROVIDER_UNAVAILABLE` |    503 | A model is down after the fallback too - "try again in a minute"                     |
| `TTS_UNAVAILABLE`      |    503 | Voice-over is off or failed - read aloud with the system voice                       |
| `INTERNAL_ERROR`       |    500 | Retry later; the message says nothing on purpose                                     |

`RATE_LIMITED` always comes with a `Retry-After` header. Codes are never repurposed: a new
meaning gets a new code, so treat an unknown code like `INTERNAL_ERROR`.

## Idempotency and retries

- `POST /v1/dreams` carries a `clientId` the app generates once per dream (8+ characters, e.g. a
  UUID) and keeps until the server has answered. Resending it - after a timeout, a lost
  connection, a relaunch - returns the same dream with `200` instead of `201`, never a second
  dream and never a second charge against the paywall or the daily limit.
- Asking for a voice-over or a share card again joins the job already running. Regenerating an
  image while one is being made answers `409 CONFLICT` - wait for the current one.
- `GET`s are always safe. Retry `5xx` and network errors with backoff; do not retry `4xx`
  except as described above.

## A dream, from telling to reading

1. `POST /v1/dreams { clientId, text, details, recordingId? }` -> `201` with the dream,
   `status: "analyzing"`, `analysisStep: 0`. `402 PREMIUM_REQUIRED` when the paywall applies.
2. Open `GET /v1/dreams/:id/events` (Server-Sent Events) for the Analysis screen:
   - `event: step` `{ analysisStep }` - tick the checklist (0..4);
   - `event: text` `{ lens, delta, reset? }` - the main lens as it is written; append deltas;
     `reset: true` means discard what you have (the writer switched provider);
   - `event: ready` `{ dream }` - the whole dream, interpretation included - go to the result;
   - `event: error` `{ code, message }`.

   The first message is always a snapshot of where the dream is, so opening the stream late
   or reconnecting never misses the end. Comments (`: keep-alive`) come every 15 s; the server
   ends a stream after 120 s - reconnect, or use the fallback. **Fallback**: poll
   `GET /v1/dreams/:id/status` every 1-2 s (`{ status, analysisStep, title, errorCode }`).

3. After `ready`, the image and the main lens' voice-over are prepared in the background
   (`image.status` / `audio` go `pending` -> `ready`); a push (`image_ready`) says when the
   picture is there. A crisis-flagged dream (`interpretation.safetyFlag`) gets no image or voice:
   show the support screen.
4. `status: "failed"` with `errorCode` -> "Try again": `POST /v1/dreams/:id/retry`.

## The dream video

`GET /v1/dreams/:id` -> `video`: the image with a slow camera move, the voice-over of the main
lens and word-by-word captions, 1080x1920 MP4 (plays inline, ready to share). `null` for a dream
without an interpretation or a safety-flagged one; `pending` until the image and the voice-over
are ready and the server has rendered it (about a minute after the interpretation, like the
image); then `ready` with `url`, `durationSec` and the `lens` read. `failed` means no video for
this dream - show the image and the voice-over as before. Once `ready`, a dream's video stays
the same (a new voice or main lens does not change it); only an image the user regenerates makes
a new one, and the old video keeps playing until it is ready. Details: [video.md](video.md).

## Resources that take a moment (202)

Image regeneration, voice-over of a lens and the share card are made by the worker:

| Request                                | Answer                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `POST /v1/dreams/:id/image/regenerate` | `202` with the dream; the new image version is `pending` - poll the dream |
| `GET /v1/dreams/:id/audio?lens=`       | the voice-over (`status`, `url`, `wordTimings` for the progress), or 404  |
| `POST /v1/dreams/:id/audio?lens=`      | `200` if it exists, `202` while it is made - poll the `GET`               |
| `GET /v1/dreams/:id/share-card`        | `200 { url, width, height }`, or `202` + `Retry-After: 1` while rendering |

Media URLs point to the media domain (images are public by unguessable key; recordings are never
public). Image variants: `url` (full), `previewUrl` (540), `thumbnailUrl` (270).

## Journal, search, insights

- `GET /v1/dreams?limit=20&cursor=&emotion=&q=` -> `{ items, nextCursor }`. Keyset pagination:
  pass `nextCursor` back as `cursor` until it is `null`; a dream told while the user scrolls
  never shifts or repeats a page. `q` searches titles, symbols, the text and the interpretation,
  words as prefixes; items then carry a `snippet`.
- `PATCH /v1/dreams/:id { notes?, title? }` - notes are saved as the user types (debounce).
- `DELETE /v1/dreams/:id` -> `204`; its files go too.
- `GET /v1/insights/week`, `/morning` (JSON `null` when there is no pattern), `/month?month=YYYY-MM`
  - computed in the user's time zone: keep `PATCH /v1/me { timezone }` current (IANA name).

## Home cards

`GET /v1/insights/cards` -> `{ cards }`: one or two cards for the top of Home, never none, from
the first day on. It replaces `/morning` on Home (that one stays for older builds). Ask again when
Home appears: the answer follows the hour and the journal, nothing is cached.

Every card carries all it shows - `overline`, `title` (may be `null`), `text`, `imageUrl` (may be
`null`; a dream image is 9:16, a Library tile 16:9) - and an `action` with a button `label`:

| `action.target`  | Opens                                        |
| ---------------- | -------------------------------------------- |
| `journal`        | the Journal (the pattern of the week)        |
| `dream`          | the dream `dreamId` (its notes)              |
| `library_symbol` | the Library symbol `slug`                    |
| `record`         | telling a new dream                          |
| `article`        | `url` on dreamerapp.io, in an in-app browser |

`kind` is for analytics and styling only: `pattern`, `dream_recap`, `dream_symbol`,
`record_prompt`, `symbol_of_day`, `tip`. Both `kind` and `target` are plain strings on purpose:
render an unknown `kind` like any other card and hide the button of an unknown `target`, so a card
added later never breaks an older build. `id` is stable for the day ("tip-stay-still").

Which cards (rules in `packages/shared/src/api/home-card-rules.ts`):

1. the user's own dreams, the first that applies: a symbol seen twice this week (`pattern`) ->
   the "For you" question of a dream from the last three days (`dream_recap`) -> a symbol of the
   last dream read in the Library (`dream_symbol`, last 30 days). Safety-flagged dreams are never
   brought back.
2. 04:00-12:00 local time while today's dream is not told: `record_prompt`; otherwise the card of
   the day - `symbol_of_day` (Library, a new one daily) or `tip` (from the site's articles,
   `home-card-tips.ts`), in turn.

With nothing personal yet, the cards of the day fill both places.

## Recordings (server speech-to-text)

Only when on-device recognition gave no text:
`POST /v1/recordings/upload-url { contentType, sizeBytes }` -> a presigned `PUT` URL (10 min,
20 MB max) -> upload the file there directly -> `POST /v1/recordings/:id/transcribe` -> `{ text }`
(the request waits up to 25 s) -> create the dream with `recordingId`. The audio is deleted right
after.

## Limits

- Per IP: 120 requests a minute over everything, tighter on sign-in.
- Per user, per route (a minute): creating dreams 10, regenerating images 5, voice-over requests
  20, retries 6.
- Per user, per day in their time zone (not the paywall - a cost ceiling):
  10 interpretations, 3 image regenerations, 10 voice-overs of other lenses. Over it:
  `429 RATE_LIMITED` with `details.limit`, `max`, `resetAt` (local midnight).

## App Attest

Routes that spend AI money (create a dream, regenerate an image, voice-over, recordings) accept
an App Attest assertion:

1. Once per install: `GET /v1/attest/challenge` -> attest a new key with it ->
   `POST /v1/attest/keys { keyId, attestation, challenge }`.
2. On those routes send `x-app-attest-key-id` and `x-app-attest-assertion`: base64 of
   `generateAssertion(keyId, SHA256("<METHOD> <path with query>\n" + body bytes))` - the exact
   bytes sent.

The server starts in `log` mode (verified, logged, not enforced); `enforce` answers
`403 ATTESTATION_REQUIRED` without a valid assertion - register a key again and retry.

## Voice

Settings -> Voice: `GET /v1/voices` -> `{ items, defaultVoiceId }`, each voice `{ id, name, gender
(male | female | neutral), accent, description, previewUrl, isDefault }`. Filter by `gender` on
the device; play `previewUrl` (MP3, null until the server made it). Save with
`PATCH /v1/me { voice: "eve" }`; `GET /v1/me` -> `voice` (the default "eve" until a pick).
New dreams are voiced - and their videos made - in the picked voice; a dream already voiced
keeps its voice. Details: [voice.md](voice.md).

## Push

`POST /v1/devices { token, environment: "sandbox" | "production" }` after every launch (the
token can change); `DELETE /v1/devices { token }` on sign-out. Payload: a generic alert (never the
dream's title or text) plus `dreamId` and `type` (`interpretation_ready`, `image_ready`); open
that dream. Both pushes of a dream share a collapse id, so the picture replaces the first one.

## Subscription

The app buys through StoreKit with RevenueCat's SDK, using the API's user id as the RevenueCat
app user id. The server learns about it from RevenueCat's webhook, usually within seconds;
`GET /v1/subscription` is the server's view (`isPremium`, `plan`, `expiresAt`, `willRenew`).
Right after a purchase, if `isPremium` is still false, poll it for a few seconds - the server also
asks RevenueCat directly when its record is missing.

## Account

`GET /v1/me`, `PATCH /v1/me` (name, goal, preferred lens, reminder, time zone),
`GET /v1/me/export` (everything the user has, as JSON), `DELETE /v1/me` -> `204`: every row goes
at once, files and third-party records follow in the background. Tell the user to cancel the
App Store subscription in Settings first - the server cannot.

## Webhooks (server to server, not for the app)

| Endpoint                       | Caller     | Authentication                                                      |
| ------------------------------ | ---------- | ------------------------------------------------------------------- |
| `POST /v1/webhooks/revenuecat` | RevenueCat | `Authorization` header equal to `REVENUECAT_WEBHOOK_AUTH`; else 401 |
| `POST /v1/webhooks/kie`        | kie.ai     | `?secret=` equal to `KIE_CALLBACK_SECRET` (kie cannot send headers) |

Both answer `200` quickly and do the work in a queue. RevenueCat events are stored by event id
(a redelivery is a no-op) and an older event never overwrites a newer state. A kie.ai callback
only wakes the job that checks the task - the result is fetched from kie.ai, never trusted from
the callback body. Details: docs/subscriptions.md, docs/ai.md.

## Try it

```bash
pnpm dev:api
curl -s -X POST localhost:3100/v1/auth/email/request -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com"}'
# the link is in apps/api/.outbox/ - take its token:
curl -s -X POST localhost:3100/v1/auth/email/verify -H 'Content-Type: application/json' \
  -d '{"token":"<token>"}'
curl -s localhost:3100/v1/me -H "Authorization: Bearer <accessToken>"
```

`pnpm --filter @dreamer/api e2e:journey` runs the whole flow above against a running API.
