# Voice-over

The "Listen" button of the Interpretation screen (US-05): ElevenLabs, only through the API -
the key never ships in the app, the audio is cached in R2 (listening again is free) and every
synthesis is billed in `ai_usage`.

## Synthesis (BE-15.1)

`src/voice/tts.service.ts`:

- **Primary: ElevenLabs through kie.ai** - an asynchronous kie.ai task like the images
  (`KIE_TTS_MODEL`, default `elevenlabs/text-to-speech-multilingual-v2`) with
  `{ text, voice, stability, similarity_boost, speed, timestamps: true }`, finished by the
  callback or by polling (docs/ai.md, "kie.ai tasks"), billed with its task.
- **Fallback: ElevenLabs directly** - `POST {ELEVENLABS_BASE_URL}/text-to-speech/{voice}/with-timestamps`
  (`ELEVENLABS_API_KEY`, `ELEVENLABS_MODEL`), synchronous, the same voice, billed as `tts` /
  `elevenlabs`. Used when kie.ai cannot start or finishes with a failure.
- **One brand voice**: `ELEVENLABS_VOICE_ID`, calm en-US, settings in `VOICE_SETTINGS`
  (stability 0.55, similarity 0.75, speed 0.95).
- **Timings**: ElevenLabs' character alignment (`alignment` / `normalized_alignment`) is folded
  into per-word `{ word, startSec, endSec }` for the progress bar; without one the words are
  spread over the duration by length. Duration from the MP3 itself (CBR 128 kbps), else from the
  alignment.
- Without keys a mock voice (silent MP3 at a reading pace, even timestamps) keeps the flow
  running locally.

Latency, kie.ai vs direct: `pnpm --filter @dreamer/api measure:tts --limit=5` - to be run
once the keys are there (PROGRESS.md, blockers); the numbers decide whether the direct API
should become primary.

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
