# Dream video

Every interpreted dream gets a short vertical video: the dream image with a slow camera move, the
voice-over of the main lens over quiet music of the dream's feeling, and word-by-word captions in
the middle - made on the server, ready to watch and share.

## How it is made

1. The interpretation queues the image (`dream-image`) and the voice-over of the main lens
   (`tts`) at once - both need its text, so neither starts before it.
2. Each, when ready, queues `dream-video/render` (`DreamVideoService.request`). The render runs
   once both are there; the first of the two finds the other missing and ends.
3. `VideoRenderer` makes it in two parts. Skia (`@napi-rs/canvas`) draws every frame of the
   camera move (`camera.ts`): a zoom from 1.04 to 1.28 with a sway (4.5% of the width) and a rise
   (4% of the height), eased in and out, in fractional pixels with smoothing - ffmpeg's `zoompan` rounds to whole pixels, so its
   slow moves stepped and juddered (about one frame in four stood still, then jumped). The raw
   frames are piped to ffmpeg, which adds a soft vignette, burns the captions (an ASS script,
   `captions.ts`, through libass), mixes the voice-over and the music, and encodes: 1080x1920,
   30 fps, H.264 `veryfast` CRF 22, AAC, `+faststart` for inline playback on iOS, the length of
   the voice-over plus 0.8 s. The drawing yields to the event loop after every frame, so the
   worker's other jobs keep running.
4. Captions: one word at a time in the middle, from the voice-over's word timings (ElevenLabs
   alignment), held until the next word starts, eased in. The logo's Cormorant Garamond
   SemiBold Italic (`assets/fonts/*.ttf`, converted from the WOFF2 - OFL), white with a soft
   navy outline.
   The mark at the bottom (`brand-mark.ts`): the app icon in a circle (`assets/brand/app-icon.png`,
   256 px from the 1024 px App Store icon) and "Mooncatch: Dream Meaning" in the caption face,
   drawn once per process as a transparent PNG and laid over every frame after the vignette,
   120 px above the bottom. The icon's centre sits on the middle of the capitals, read off a
   drawn "M" (Skia's metrics for this italic do not match where it draws the glyph).
5. Music (`music.ts`): a set per feeling in storage - `music/<fear|joy|anxiety|calm|confusion>/`,
   and `music/neutral/` for a dream without feelings or a feeling whose set is empty. A dream
   with several feelings takes one of them; then a track of the set, and a start anywhere that
   keeps the whole video inside the track (clear of its last 3 s). A track shorter than the
   video starts at 0 and repeats. The choices are random across dreams but seeded by the
   video's hash, so a retried render picks the same. Mixed under the voice at
   `VIDEO_MUSIC_VOLUME` (0.15), faded in over 1 s and out over 1.5 s; it carries on through the
   0.8 s tail. No music in storage, or a download that fails: the video is made without it.
   The worker keeps the tracks it played in its temp folder (keys carry a content hash).
6. Stored at `users/<user>/dreams/<dream>/video-<hash>.mp4` (the hash is of the template
   version, the image key and the voice-over key) and recorded in `dream_videos` (key,
   duration, lens, the image it was made from). **Once made, a video is fixed**: a new voice,
   main lens, voice-over, model or template never re-renders it. The one exception is an image
   the user regenerates: the video is made again with the new image and the same voice-over
   (the old one plays until then, and its file is deleted after). A video made before
   `dream_videos` existed is adopted by the next render job, not rendered again.

## The music library

Tracks are not in git (about 110 MB): `pnpm --filter @dreamer/api music:sync <dir>` takes a
folder of `fear/ joy/ anxiety/ calm/ confusion/ neutral/` MP3s and uploads them to the storage of
the environment (R2 env vars; the local `.storage` without them). Every track is prepared first:
silence trimmed at both ends, loudness set to -16 LUFS (EBU R128, a speech level - so the volume
is a share of the voice), CBR 128 kbps stereo without tags, which lets the worker read a track's
length from its size. A set in storage ends up exactly as its folder; a set without a folder is
left alone. About 5 minutes for 46 tracks.

The first library (October 2026) is 46 tracks from Pixabay (Pixabay Content License: free for
commercial use in videos, no attribution; the originals live outside the repo). Before
production, check each track for Content ID claims - some Pixabay authors register their music,
which can mute a shared video on YouTube or Instagram.

## In the API

`GET /v1/dreams/:id` -> `video`: `null` (no interpretation, or a safety-flagged one), else
`{ status, url, durationSec, lens, width, height }` - `pending` until it is rendered, `ready`
with a URL, `failed` when the image or the voice-over failed or the render failed every attempt
(not retried for 7 days with the same inputs). The lens is the main lens when it is voiced, else
the voice-over the dream already has.

## Cost and load

No model call - ffmpeg only. One render at a time per worker (`QUEUE_CONCURRENCY_DREAM_VIDEO`
to change it); a 30-second video takes about 10 s on a laptop, a few times that on a small
Railway CPU. `VIDEO_TEMPLATE_VERSION` marks a change of the look; it applies to new videos only
(made ones are fixed). A dream without a video while its image and voice-over are ready (a lost
job) queues a render when it is opened - one job per video hash, however often the app asks.
v2 (October 2026) added the music, v3 the Skia camera, v4 a stronger move and quieter music
(0.15), v5 the icon and the Mooncatch name in the mark, v6 the icon centred on the capitals.
