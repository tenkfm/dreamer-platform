# AI pipeline

How a told dream becomes an interpretation on the phone: the providers, the prompt, the
safety net, the delivery to the app and how the quality and the cost are checked.

## Providers

One client for every generative model (`apps/api/src/ai`). Model names, URLs and prices
come only from env - changing a model is a config change, never a code change.

| Role     | Provider                            | Env                                                                              |
| -------- | ----------------------------------- | -------------------------------------------------------------------------------- |
| Primary  | kie.ai, OpenAI-compatible endpoint  | `KIE_API_KEY`, `KIE_LLM_BASE_URL`, `KIE_LLM_MODEL`, `KIE_LLM_STRUCTURED`         |
| Fallback | Google AI Studio, OpenAI-compatible | `GOOGLE_AI_STUDIO_API_KEY`, `GOOGLE_AI_STUDIO_BASE_URL`, `GEMINI_FALLBACK_MODEL` |

Both go through LangChain `ChatOpenAI` with a different `baseURL`. Without keys the API runs
on a deterministic mock provider (development, tests, CI).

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
