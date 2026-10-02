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
- **Model**: `eleven_v4` (October 2026; `ELEVENLABS_MODEL`), which also returns the character
  alignment the captions need. Settings for every voice in `VOICE_SETTINGS` (stability 0.55,
  similarity 0.75, speed 0.95).
- **The user's voice**: see "Voices" below.
- **Timings**: ElevenLabs' character alignment (`alignment` / `normalized_alignment`) is folded
  into per-word `{ word, startSec, endSec }` for the progress bar; without one the words are
  spread over the duration by length. Duration from the MP3 itself (CBR 128 kbps), else from the
  alignment.
- Without keys a mock voice (silent MP3 at a reading pace, even timestamps) keeps the flow
  running locally.

A failed synthesis is retried by the queue (3 attempts); after the last one the row is
`failed` and the app reads the lens with the system voice.

## Voices

Settings -> Voice: the user picks the voice their dreams are read in.

- **Catalog** (`src/voice/voices.ts`): 27 English voices of the ElevenLabs account - calm
  voices to read a dream first, then character voices (villains, a cowboy, a warrior...) for a
  dream told as a story; our ids ("eve", "george"), the ElevenLabs id stays on the server.
  Default **Eve** (`G4Wh6MqJNTzYtuAeMqv5`, a warm audiobook narrator). Left out: the Russian
  and German voices, the old brand voice Sarah (`EXAVITQu4vr4xnSDxMaL`) and Clint (W. Clint
  Oxley, `fbIG6gEosVIM95R5qOna`, the first default, taken out in October 2026). A profile that
  picked a voice later taken out reads in the default; dreams already voiced keep their voice.
  A new voice must be in the account's "My Voices" first.
- **`GET /v1/voices`** -> `{ items: [{ id, name, gender, accent, description, previewUrl,
isDefault }], defaultVoiceId }`. The app filters by `gender` (male / female / neutral) and
  plays `previewUrl`. **`PATCH /v1/me { voice }`** saves the pick (an unknown id is 400
  `VALIDATION_FAILED`); `GET /v1/me` has `voice`, the default until one is picked.
- **Which voice a voice-over uses**: a dream keeps the voice it was first voiced in - its other
  lenses and its video too; a dream not voiced yet takes the user's current voice. So a new pick
  reads new dreams, and old ones are never voiced again (no cost, no changed videos).
- **Previews**: the worker, when it starts, voices `PREVIEW_TEXT` (two lines about a dream) in
  each voice that has none, with the current model, and stores it at
  `voices/previews/<id>-<hash>.mp3` - the hash covers the voice, model and text, so changing any
  of them makes new previews and deletes the old ones. one short synthesis per voice, once, billed as `tts`
  without a user. Until a preview exists its `previewUrl` is null (the API sees new ones within
  5 minutes).

## Queue, cache and endpoints (BE-15.2)

- After a ready interpretation (not safety-flagged) the worker queues `tts/lens` for the
  **main lens**: it is voiced while the user reads, so "Listen" plays at once.
- `dream_audio` holds one row per (dream, lens) and the ElevenLabs `voiceId` it was read in.
  **A ready voice-over is final**: a new voice, model or setting never voices a dream again. Its
  `textHash` covers the text, the voice and the model: the same text is never voiced twice, and a changed one never plays stale audio.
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
