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

- The `push` queue (5 tries, exponential backoff) gets `interpretation_ready` when an
  interpretation is saved and `image_ready` when its picture is stored.
- APNs over HTTP/2 with token auth: the `.p8` key (`APNS_PRIVATE_KEY`, `APNS_KEY_ID`,
  `APPLE_TEAM_ID`), topic `APPLE_BUNDLE_ID`; a provider JWT reused for 50 minutes and signed
  again if Apple answers `ExpiredProviderToken`. Each device goes to the host of its own
  environment (sandbox / production).
- The alert is generic ("Your dream is ready" / "Your dream has a picture") - a dream's title
  or text never shows on the lock screen. The payload carries `dreamId` and `type`; the app
  opens that dream. Both pushes of a dream share the collapse id `dream-<id>`, so the picture
  replaces the first notification. In the foreground the app does not show them.
- `410` or `BadDeviceToken` / `Unregistered` / `DeviceTokenNotForTopic`: the token is deleted.
  `429`, `5xx`, a network error: the job is retried.
- `push_sent` goes to analytics. Without the key pushes are only recorded (mock).
