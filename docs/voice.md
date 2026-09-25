# Voice-over

The "Listen" button of the Interpretation screen (US-05): ElevenLabs, only through the API -
the key never ships in the app, the audio is cached in R2 (listening again is free) and every
synthesis is billed in `ai_usage`.

## Synthesis (BE-15.1)

`src/voice/tts.service.ts`:

- **ElevenLabs directly, always** (a product decision, 2026-09-25: speech does not go through
  kie.ai - its ElevenLabs model failed every request on staging) -
  `POST {ELEVENLABS_BASE_URL}/text-to-speech/{voice}/with-timestamps` (`ELEVENLABS_API_KEY`,
  `ELEVENLABS_MODEL`), synchronous (about 6 s for a lens), billed as `tts` / `elevenlabs`.
  Called only from the `tts` queue - an HTTP request marks the lens pending and returns.
- **One brand voice**: `ELEVENLABS_VOICE_ID`, calm en-US, settings in `VOICE_SETTINGS`
  (stability 0.55, similarity 0.75, speed 0.95).
- **Timings**: ElevenLabs' character alignment (`alignment` / `normalized_alignment`) is folded
  into per-word `{ word, startSec, endSec }` for the progress bar; without one the words are
  spread over the duration by length. Duration from the MP3 itself (CBR 128 kbps), else from the
  alignment.
- Without keys a mock voice (silent MP3 at a reading pace, even timestamps) keeps the flow
  running locally.

A failed synthesis is retried by the queue (3 attempts); after the last one the row is
`failed` and the app reads the lens with the system voice. Voice on staging: Sarah
(`EXAVITQu4vr4xnSDxMaL`, calm en-US premade).

## Queue, cache and endpoints (BE-15.2)

- After a ready interpretation (not safety-flagged) the worker queues `tts/lens` for the
  **main lens**: it is voiced while the user reads, so "Listen" plays at once.
- `dream_audio` holds one row per (dream, lens). Its `textHash` covers the text, the voice and
  the model: the same text is never voiced twice, and a changed one never plays stale audio.
  The MP3 goes to R2 as `users/<user>/dreams/<dream>/audio-<lens>-<hash>.mp3` (deleted with the
  dream and the account).
- `GET /v1/dreams/:id/audio?lens=` - `{ lens, status, url, durationSec, wordTimings }`. The main
  lens is `pending` until its voice-over is ready; an alternative lens nobody asked for is 404.
- `POST /v1/dreams/:id/audio?lens=` (premium) - 200 when the voice-over exists (free), 202 while
  it is being made; poll GET. Changing the main lens needs nothing new if that lens is voiced.
- Failures: kie.ai failing to start or finishing with an error falls back to ElevenLabs
  directly; if that fails too (or has no key) the lens is `failed` (`audio_failed` in
  analytics) and a new POST tries again.

## Contract for iOS (BE-15.3)

`VoicePlayer` in the app:

1. On the Interpretation screen, `GET /v1/dreams/:id/audio?lens=<main>`: usually `ready` by the
   time the user taps Listen; `pending` -> poll every second.
2. Another lens: `POST ...audio?lens=<lens>` -> 202, poll `GET` until `ready` (target: <= 8 s).
   200 means it was voiced before - play at once.
3. Progress: `durationSec` and `wordTimings` (`{ word, startSec, endSec }`), words in reading order.
4. System voice (AVSpeechSynthesizer) when the answer is `failed`, 503 `TTS_UNAVAILABLE`, or
   nothing is ready after ~8 s - quietly, no error for the user. `TTS_ENABLED=false` is the
   server-side kill switch (cost, an outage): every audio call answers `TTS_UNAVAILABLE`.

Limits: voicing an alternative lens counts against `AI_LIMIT_TTS_ALT_PER_DAY` (429
`RATE_LIMITED` with `resetAt`); the main lens and anything already voiced are free.

Analytics: the server sends `audio_ready` / `audio_failed`; the app sends `read_aloud_played`
`{ lens, fallback }`, `read_aloud_completed` `{ lens, fallback, listenedPct }` and
`read_aloud_fallback` `{ lens, reason }` (docs/tracking-plan.md).
