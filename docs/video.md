# Dream video

Every interpreted dream gets a short vertical video: the dream image with a slow camera move, the
voice-over of the main lens and word-by-word captions in the middle - made on the server, ready
to watch and share.

## How it is made

1. The interpretation queues the image (`dream-image`) and the voice-over of the main lens
   (`tts`) at once - both need its text, so neither starts before it.
2. Each, when ready, queues `dream-video/render` (`DreamVideoService.request`). The render runs
   once both are there; the first of the two finds the other missing and ends.
3. `VideoRenderer` burns it with ffmpeg: the image scaled to 2160x3840 and moved with
   `zoompan` (a 14% zoom in with a gentle drift - smooth because it works on the 2x source), a
   soft vignette, the voice-over (MP3 -> AAC) and the captions as an ASS script (`captions.ts`)
   through libass. 1080x1920, 30 fps, H.264 `veryfast` CRF 22, `+faststart` for inline playback
   on iOS, the length of the voice-over plus 0.8 s.
4. Captions: one word at a time in the middle, from the voice-over's word timings (ElevenLabs
   alignment), held until the next word starts, eased in. The logo's Cormorant Garamond
   SemiBold Italic (`assets/fonts/*.ttf`, converted from the WOFF2 - OFL), white with a soft
   navy outline. A quiet "Dreamer" mark at the bottom.
5. Stored at `users/<user>/dreams/<dream>/video-<hash>.mp4`; the hash is of the template
   version, the image key and the voice-over key, so a new image (regeneration) or a new main
   lens makes a new video and the old one is deleted. No database row: the detail works the
   state out from what exists.

## In the API

`GET /v1/dreams/:id` -> `video`: `null` (no interpretation, or a safety-flagged one), else
`{ status, url, durationSec, lens, width, height }` - `pending` until it is rendered, `ready`
with a URL, `failed` when the image or the voice-over failed or the render failed every attempt
(not retried for 7 days with the same inputs). The lens is the main lens when it is voiced, else
the voice-over the dream already has.

## Cost and load

No model call - ffmpeg only. One render at a time per worker (`QUEUE_CONCURRENCY_DREAM_VIDEO`
to change it); a 30-second video takes about 10 s on a laptop, a few times that on a small
Railway CPU. `VIDEO_TEMPLATE_VERSION` re-renders every video when the look changes.
