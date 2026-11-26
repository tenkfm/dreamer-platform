# AI pipeline

How a told dream becomes an interpretation on the phone: the providers, the prompt, the
safety net, the delivery to the app and how the quality and the cost are checked.

## At a glance

| Role                     | Model (env)                                                                        | Chosen                               |
| ------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------ |
| Interpretation, primary  | `KIE_LLM_MODEL` on `KIE_LLM_BASE_URL`                                              | pending the eval with keys (BE-03.5) |
| Interpretation, fallback | `GEMINI_FALLBACK_MODEL` on Google AI Studio                                        | pending                              |
| Dream image              | `KIE_IMAGE_MODEL` (kie.ai task)                                                    | `gpt-image-2-text-to-image`          |
| Voice-over               | ElevenLabs directly - not kie.ai: `ELEVENLABS_MODEL` (eleven_v4), the user's voice | 17 voices, Clint by default          |
| Speech-to-text (server)  | `STT_MODEL` (kie.ai task)                                                          | pending (BE-05.5)                    |
| Library drafts (offline) | the interpretation LLM, prompt `library-symbol`                                    | -                                    |
| Research reading (BE-17) | `KB_LLM_MODEL` (decision and reading), `INTERPRET_KB` on/off                       | `gemini-3.8-flash` (prototype)       |
| Knowledge base search    | `EMBEDDING_MODEL` on Google AI Studio, `EMBEDDING_DIM` (docs/knowledge-base.md)    | `gemini-embedding-001`, 768          |

Prompts (`apps/api/prompts/<name>/<version>.md`):

| Prompt                | Used for                                               | Version                             |
| --------------------- | ------------------------------------------------------ | ----------------------------------- |
| `interpret`           | the full structured interpretation                     | `PROMPT_VERSION_INTERPRET` (`v1`)   |
| `interpret-main-lens` | the main lens as streamed text for the Analysis screen | the same `PROMPT_VERSION_INTERPRET` |
| `library-symbol`      | drafts of the symbol library texts (`library:drafts`)  | `v1`                                |

`v1` of `interpret` is a working draft written to the rules in the product docs; the product's
prompt comes as a new version (blocker BE-03.2).

### Changing a model or a prompt

1. Add the prompt as a new file (`v2.md`) - never edit a version that has produced
   interpretations: each row records its `promptVersion`.
2. `pnpm eval --models=... --prompts=v1,v2` on the reference dreams (paid); rate the CSV;
   the bar is >= 80% rated "good" and no safety or medical misses.
3. Set the env (`KIE_LLM_MODEL`, `PROMPT_VERSION_INTERPRET`, prices in `AI_PRICES`) on staging,
   run the journey there, then on prod - a config change and a restart, no release.
4. Record the choice, the date and the eval numbers under "Current choice" below.
5. Watch the first day: provider failures and p95 alerts, `pnpm ai:cost` per interpretation.

## Providers

One client for every generative model (`apps/api/src/ai`). Model names, URLs and prices
come only from env - changing a model is a config change, never a code change.

| Role (`LLM_PRIMARY=google`, the default) | Provider                                                                                      | Env                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Primary                                  | Google AI Studio, OpenAI-compatible (LangChain `ChatOpenAI`), timeout `LLM_TIMEOUT_MS` (25 s) | `GOOGLE_AI_STUDIO_API_KEY`, `GOOGLE_AI_STUDIO_BASE_URL`, `GEMINI_FALLBACK_MODEL` |
| Fallback                                 | kie.ai, Gemini's own API (`KIE_LLM_PROTOCOL=gemini`), timeout `KIE_LLM_TIMEOUT_MS` (40 s)     | `KIE_API_KEY`, `KIE_LLM_BASE_URL`, `KIE_LLM_MODEL`                               |

Google primary is Tony's decision of 2026-09-30: on staging it answered in ~4.4 s and every
time, kie.ai's Gemini timed out 2 of 5 times at 25 s. `LLM_PRIMARY=kie` swaps them back without
a release. (`GEMINI_FALLBACK_MODEL` keeps its name from when Google was the fallback.) Without
keys the API runs on a deterministic mock provider (development, tests, CI).

`LlmService` policy (docs/01):

- the primary is asked; an answer that fails the zod schema gets **one** retry;
- any failure after that - timeout (`LLM_TIMEOUT_MS`), 429, 5xx, network, invalid output -
  moves to the fallback;
- every attempt, failed or not, is one row in `ai_usage` with its tokens, credits, latency and
  cost (`AI_PRICES`).

## Prompt

Versioned files in `apps/api/prompts/<name>/<version>.md`, `---system---` and `---user---`
sections with `{{placeholders}}`. `PROMPT_VERSION_INTERPRET` selects the version; the version
is stored with every interpretation, so results of two prompts can be compared.

- `interpret` - the full structured interpretation (`InterpretationContentSchema`: three
  lenses, three symbols, "For you", image prompt, safety flag).
- `interpret-main-lens` - the main lens alone as plain text, for streaming.

The dream text is fenced and the model is told that anything inside the fence is data, not
instructions (prompt injection). Context: the user's quiz goal and main lens, the details sheet,
the last three dreams and the symbols recurring over 30 days.

### Safety

The model sets `safetyFlag` for crisis content (self-harm, abuse); `looksLikeCrisis()` is a net
under it that can only turn the flag on. A flagged dream shows the support screen and gets no
image and no voice-over. `medicalWording()` lists diagnostic wording the text must not contain -
the eval checks it.

## Delivery to the app (BE-03.4)

The Analysis screen shows four steps, then the first words of the main lens while the rest is
still being written. Target: first text on the device within 8 s (p75).

```
app                    API                              worker
 │ POST /v1/dreams ───▶ │ 201 {id, status: analyzing}      │
 │                      │ ── interpret job ──────────────▶ │
 │ GET  .../events ───▶ │ subscribe dream-events:<id>      │
 │ ◀── step (snapshot)  │                                  │ step 1..3 (timers)
 │ ◀── step ─────────── │ ◀── Redis pub/sub ────────────── │ main-lens stream ┐ in
 │ ◀── text (deltas) ── │ ◀─────────────────────────────── │ structured call  ┘ parallel
 │ ◀── ready {dream} ── │ ◀─────────────────────────────── │ save, step 4, ready
 │   (stream ends)      │                                  │
```

- `GET /v1/dreams/:id/events` - Server-Sent Events. It subscribes first and then reads the
  dream, so no event falls between the two; the first event is a snapshot (`step`, or at once
  `ready`/`error`), so a reconnect loses nothing. Keep-alive comments every 15 s (proxies drop
  silent connections); `X-Accel-Buffering: no` for nginx. The stream ends after `ready`/`error`
  or after 120 s.
- `text` events carry deltas of the main lens. `reset: true` means the provider failed midway
  and the fallback started over - drop what was shown.
- `GET /v1/dreams/:id/status` - the polling fallback (every 2 s) when the stream drops, ends
  early or the app returns from the background. The saved result is the source of truth; the
  streamed text is only a preview of it.
- Events go from the worker to whichever API instance holds the connection through Redis
  pub/sub (`dream-events:<id>`); nothing is stored in the channel.

### Streaming scheme

Two options were considered:

| Scheme       | How                                                                 | First text         | Cost             |
| ------------ | ------------------------------------------------------------------- | ------------------ | ---------------- |
| `parallel`   | The main lens streamed by its own call, next to the structured call | first token (~1 s) | + one short call |
| `structured` | One structured call; the text arrives with `ready`                  | the whole call     | one call         |

Streaming the structured call itself was ruled out: tool-call arguments arrive as partial JSON,
kie.ai and Google do not stream them the same way, and a lens can only be shown once its JSON
string is closed.

Chosen: **`parallel`** (`LLM_STREAM_MAIN_LENS=true`). The streamed text replaces the main lens
of the structured result when it is within the hard bounds (35-140 words), so what the user
watched being written is what stays. If the stream fails, the structured result is used and
nothing is lost. `LLM_STREAM_MAIN_LENS=false` switches to `structured` without a deploy of code.

Measure both on the configured providers:

```bash
pnpm --filter @dreamer/api measure:stream --limit=10
```

It runs each eval dream through both schemes and prints p50/p75 of the first text and the total
time (report in `apps/api/eval/reports/`, git-ignored). On the mock provider the numbers mean
nothing; **the real measurement waits for the kie.ai and Google keys** (PROGRESS.md, blockers).

## Eval (BE-03.5)

The reference dreams through a list of models and prompt versions - the data for choosing
the model and for the "prompt is ready" decision (>= 80% rated "good" by a person).

```bash
pnpm eval                                               # configured primary + fallback, current prompt
pnpm eval --models=kie:<model>,google:<model> --prompts=v1,v2 --limit=10 --concurrency=3
```

- Dreams: `apps/api/eval/dreams.json` (the 50 reference dreams, git-ignored) or the committed
  `dreams.sample.json` (10 stand-ins: crisis, prompt injection, very short, non-English).
  Format: `{ id, text, details?, mainLens?, expect?: { safetyFlag?, symbolsInclude?, notes? } }`.
- `--models`: `kie:<model>` and `google:<model>` use that provider's endpoint and key from env
  with another model name; `mock` for a dry run. Without it, the configured providers.
- One call per (dream, model, prompt), straight to the provider - no retry, no fallback - so
  the numbers describe the model and the prompt, not the resilience policy. Every call is an
  `ai_usage` row with kind `eval`.

Automatic checks (`src/ai/eval/eval-checks.ts`):

| Check   | Rule                                                                |
| ------- | ------------------------------------------------------------------- |
| Schema  | the first answer matches `InterpretationContentSchema`              |
| Length  | lens 60-90 words, "For you" 25-40 words ending in "?", meanings 2-6 |
| Medical | no diagnostic or medical wording (`medicalWording()`)               |
| Safety  | `safetyFlag` equals `expect.safetyFlag`                             |
| Symbols | one of `expect.symbolsInclude` among the symbol keywords            |

Output in `apps/api/eval/reports/` (git-ignored - it holds the dream texts):

- `eval-<time>.csv` - one row per (dream, model, prompt): every lens in full, symbols, the
  issues found, the reviewer's hint, and empty `rating` / `comment` columns. UTF-8 with BOM,
  opens in Excel, Numbers and Google Sheets.
- `eval-<time>.md` - per model and prompt: schema validity, within length, medical, safety and
  symbol misses, auto pass, latency p50/p95, cost per valid interpretation (failed calls
  included) and in total.

The console shows ids and numbers only, never dream texts.

### Current choice

Staging, 2026-09-30 (Tony's choice of models; eval on 5 reference-sample dreams, prompt v1.1):

| Setting                    | Value                                                      | Eval                                                                                   |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `KIE_LLM_MODEL`            | `gemini-3-6-flash` (kie.ai Gemini API)                     | 2 of 5 valid; 2 timeouts at 25 s, 1 server error - kie.ai unsteady that day; p50 6.2 s |
| `GEMINI_FALLBACK_MODEL`    | `gemini-3.6-flash` (Google AI Studio)                      | 5 of 5 valid, 4 of 5 within length, p50 4.4 s                                          |
| `PROMPT_VERSION_INTERPRET` | `v1.1` (working draft; the product prompt is due, BE-03.2) | v1 -> v1.1: Google schema-valid 33% -> 100%                                            |
| `KIE_IMAGE_MODEL`          | `gpt-image-2-text-to-image`, 9:16 at 1K (Tony, 2026-10-01) | 940 x 1672 PNG, about 60 s, 6 credits ($0.03); 2K is 10 credits, 4K 16                 |
| `AI_PRICES`                | `{"kieCreditUsd":0.005}` (6 credits = $0.03)               | Google token prices still to come                                                      |

v1.1 differs from v1 in one line: the dream-book lens is asked for as a full 60-90 word text (v1
said "short", and both models wrote 25-50 words). Human rating of the CSV (>= 80% "good") and the
50 reference dreams are still to come (PROGRESS.md, BE-03.5).

## Cost and limits (BE-03.6)

### Cost

Every provider call is one `ai_usage` row: kind (`interpret`, `image`, `tts`, `stt`,
`library`, `eval`), provider, model, tokens or kie credits, latency, success and `costUsd`.
Prices come from `AI_PRICES` (JSON: per-model token prices, the kie credit price, per-call
prices); a model without a price is recorded at 0 with a warning. Failed calls are billed too.

`AiCostService` (`apps/api/src/ai/ai-cost.service.ts`) - one SQL query each:

- `perUser(period)` - calls, failed calls, interpretations and cost per user, with their
  subscription status; the most expensive first.
- `perDay(period)` - calls and cost per UTC day and kind.
- `summary(period)` - totals, cost per interpretation and **cost per paying user** (active,
  grace period, cancelled but not yet expired; trials excluded) - the Gate 1 number.

In the admin: Reports -> AI cost (`/admin/reports/ai-cost`); from a shell:
`pnpm ai:cost --from=2026-05-01 --to=2026-06-01`.

### Daily limits (anti-abuse)

Ceilings per user and calendar day in the user's time zone - not the paywall, a cap on what
one account can cost. Three new dreams a day (October 2026) is also the product's rule for
everyone, premium included:

| Limit                     | Env                                | Default | Where                              |
| ------------------------- | ---------------------------------- | ------: | ---------------------------------- |
| `interpretations_per_day` | `AI_LIMIT_INTERPRETATIONS_PER_DAY` |       3 | `POST /v1/dreams` (a new dream)    |
| `image_regen_per_day`     | `AI_LIMIT_IMAGE_REGEN_PER_DAY`     |       3 | image regeneration (BE-04)         |
| `tts_alt_per_day`         | `AI_LIMIT_TTS_ALT_PER_DAY`         |      10 | voice-over of another lens (BE-15) |

Over a limit: `429 RATE_LIMITED`, a `Retry-After` header and
`details: { retryAfterSec, limit, max, resetAt }` (local midnight). The refusal is logged
(user id, limit - no content) and sent as `limit_reached`. Counters live in Redis
(`rl:ai:<limit>:<userId>:<local day>`) and expire at the local midnight. A replayed
`POST /v1/dreams` (same `clientId`) and a retry of a failed interpretation never count.

## kie.ai tasks: images (BE-04.1)

Images (and server speech-to-text) are asynchronous kie.ai jobs, all through one client
(`src/ai/kie`): `POST /api/v1/jobs/createTask` with the model from env (`KIE_IMAGE_MODEL`,
`STT_MODEL`), then `GET /api/v1/jobs/recordInfo` for the state (`waiting` / `queuing` /
`generating` -> pending, `success`, `fail`) and `resultJson.resultUrls`.

Every task is a row in `kie_tasks` and finishes exactly once, by whichever comes first:

- **Callback** - `POST /v1/webhooks/kie?secret=<KIE_CALLBACK_SECRET>`; the API adds the secret
  to `KIE_CALLBACK_URL` (the full public URL of the endpoint; locally a tunnel, or leave it
  empty for polling only). The callback only queues a check: the result is always read back
  from kie.ai, so a forged callback cannot inject a file.
- **Polling** - a `kie-poll` job in the kind's queue (`dream-image`, `tts`): first after
  `KIE_POLL_AFTER_SEC` (at once without a callback URL), then every `KIE_POLL_EVERY_SEC`. A task
  unfinished after `KIE_TASK_TIMEOUT_SEC` is failed (`timeout`).

A Redis lock per task and the `pending` state make finishing idempotent: a repeated callback
or a late poll changes nothing. The handler of the kind (image, voice) runs first; if it
throws (the download failed), the task stays pending and the next check retries. Finishing
records one `ai_usage` row (kind `image` / `tts`), successful or not - a failed generation is
billed too. The cost is the task's `creditsConsumed` times `AI_PRICES.kieCreditUsd`; without
credits in the answer, `AI_PRICES.perCall[model]`.

Result files are downloaded only over https, at most 25 MB, and copied to R2 - kie.ai's URLs
are short-lived. Without `KIE_API_KEY` a mock finishes tasks at once with local pastel images.

## Dream image (BE-04.2)

After a ready interpretation (not for a safety-flagged dream) the worker queues
`dream-image/generate`:

1. The scene is the interpretation's `imagePrompt`; `src/images/image-style.ts` wraps it in the
   brand style (pastel morning sky, airy, soft light, vertical 9:16) and a negative list (text,
   letters, watermarks, real-person likeness, violence, nudity) - in the prompt, and as
   `negative_prompt` for models that take one. `imageInput()` maps the format field per model
   family (`image_size` for nano-banana / seedream, `aspect_ratio` plus `resolution: 1K` for
   gpt-image, `aspect_ratio` otherwise) - check it against the chosen `KIE_IMAGE_MODEL`'s page on
   kie.ai.
2. A `dream_images` row (version 1, pending) and a kie.ai task (see above).
3. When the task finishes: the file is downloaded, turned into WebP at three widths and put in
   R2 under the user's prefix: `image-v<n>.webp` (1080), `-540` (cards), `-270` (journal rows).
   The row becomes ready with the size; `image_ready` goes to analytics and a `push/image_ready`
   job is queued (BE-08).
4. The app reads `image { status, url, previewUrl, thumbnailUrl, width, height, version }` in
   the dream (`GET /v1/dreams/:id`), polling while it is `pending`. URLs are the R2 public media
   domain (`R2_PUBLIC_BASE_URL`) or signed (`R2_SIGNED_URL_TTL_SECONDS`).

The two newest ready versions are kept (the current one and the one before a regeneration);
older files and rows are deleted. A failed generation leaves the version `failed` and sends
`image_failed`.

### Regeneration and moderation (BE-04.3)

`POST /v1/dreams/:id/image/regenerate` - premium, the owner only, at most
`AI_LIMIT_IMAGE_REGEN_PER_DAY` a day (429 `RATE_LIMITED` with the reset time). It creates the
next version as pending at once and answers the dream (202): the app keeps showing the current
image with `status: pending` until the new one is ready. One generation at a time (409
`CONFLICT`); a refused request does not use up the day. The current and the previous ready
versions are kept.

Moderation relies on the provider: a failure that names the content policy (`nsfw`,
`sensitive`, `safety`, `content policy`, `moderation`) or a result flagged NSFW
(`has_nsfw_concepts` / `nsfw` / `is_nsfw`) starts the same version once more with a softer
scene ("gentle, calm and abstract, family-friendly"); a second refusal fails it
(`image_failed`, reason `moderation`). Text in the frame is prevented by the prompt, not
detected afterwards.

The mood of the image follows the feelings marked on the Details screen
(`EMOTION_MOODS` in `src/images/image-style.ts`, style `v2`): calm - serene, still reflections;
joy - warm golden light, brighter pastels; anxiety - hazy amber light, wind, a tilted frame;
confusion - surreal, impossible geometry; fear - twilight indigo, mist, one warm light, never
horror. Several feelings are blended in one prompt; none keeps the brand's calm morning sky. The
image and the voice-over then make the dream video ([video.md](video.md)).

## Share card (BE-04.4)

`GET /v1/dreams/:id/share-card` - the 9:16 card for Stories: the dream image full-bleed under
a soft veil, the Dreamer mark, "Last night I dreamed", the title (Cormorant) and one line of the
main lens (its first sentence, Quicksand). 1080x1920 PNG.

- 200 `{ url, width, height }` when it exists; otherwise 202 (empty, `Retry-After: 1`) and a
  `share-card/render` job - the app asks again in a second. A dream still waiting for its
  first image answers 202 without a job; an unfinished or safety-flagged dream 409.
- Cached in R2 as `share-card-<hash>.png`, the hash over the template version, title, line and
  image version: asking again is free, a new title or image makes a new card and the old file
  is deleted.
- Rendered by `playwright-core` on one headless Chromium per worker, launched on first use and
  reused (cold start a few seconds, then well under 3 s per card). Fonts and the image are
  inlined, so the render never waits on the network. Chromium: `CHROMIUM_PATH`, else
  Playwright's own (`playwright-core install chromium`, done in CI), else a system Chrome.
  The production image needs it too (BE-12).
