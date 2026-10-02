# Push notifications

Only event pushes come from the server; the morning reminder is a local notification in the
app.

## Devices

- `POST /v1/devices` `{ token, environment }` - on every launch with notification permission
  (tokens rotate). Stored lower-case; a token belongs to one account, so signing in as someone
  else on the device moves it.
- `DELETE /v1/devices` `{ token }` - on sign-out or when notifications are turned off.
- Deleted with the account.

## Sending (BE-08.1)

- The `push` queue (5 tries, exponential backoff) gets two pushes per dream:
  `interpretation_ready` when the interpretation is saved, and `video_ready` when the dream's
  first video is stored (the image, the voice-over and the music in one, a couple of minutes
  later). The video push goes only for a dream told within the last hour and only for its first
  video (job id `push.video.<dream>`), so a re-render - a new image, a new template, an old dream
  opened - never pushes again. No video (no voice-over, a safety-flagged dream, a failed render):
  no second push. `image_ready` is no longer sent (October 2026; the type is still accepted).
- APNs over HTTP/2 with token auth: the `.p8` key (`APNS_PRIVATE_KEY`, `APNS_KEY_ID`,
  `APPLE_TEAM_ID`), topic `APPLE_BUNDLE_ID`; a provider JWT reused for 50 minutes and signed
  again if Apple answers `ExpiredProviderToken`. Each device goes to the host of its own
  environment (sandbox / production).
- The alert is generic ("Your dream is ready" / "Your dream video is ready") - a dream's title
  or text never shows on the lock screen. The payload carries `dreamId` and `type`; the app
  opens that dream. Both pushes of a dream share the collapse id `dream-<id>`, so the video push
  replaces the first notification. In the foreground the app does not show them.
- Every send is logged with its type, dream id and how many of the user's devices took it
  ("sent to 1 of 1 device(s)", "the user has no devices") - never a token.
- `410` or `BadDeviceToken` / `Unregistered` / `DeviceTokenNotForTopic`: the token is deleted.
  `429`, `5xx`, a network error: the job is retried.
- `push_sent` goes to analytics. Without the key pushes are only recorded (mock).
