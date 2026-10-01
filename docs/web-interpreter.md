# Web dream interpreter (dreamerapp.io/dream-interpreter)

A free taste of Dreamer on the site: a visitor describes a dream (typing or the browser's
voice input), marks how it felt and gets **one lens (Psychology, 120-150 words) and three key
symbols** linked to our articles. Everything else - the Spiritual and Dream book lenses, the dream
image, voice read-out, the journal and patterns - is shown locked and leads to the App Store.

## How a request travels

```
browser -> dreamerapp.io/api/web/*  (Caddy in the site container)
        -> http://api.railway.internal:<PORT>/v1/web/*  + x-web-proxy-key
```

- One origin for the browser, so no CORS. The API answers `/v1/web/*` only with
  `x-web-proxy-key` = `WEB_PROXY_KEY` (in production; open locally without the key), so nobody
  calls it around the site. The site service has `API_UPSTREAM` and the same `WEB_PROXY_KEY`.
- The visitor's IP is Cloudflare's `CF-Connecting-IP` (trusted because the call came through
  the proxy). These routes skip the global per-IP throttle (behind the proxy every request shares
  a socket address) and have their own: `WEB_REQUESTS_PER_MINUTE` (10) requests a minute per visitor.
- Share pages: `dreamerapp.io/d/<id>` -> `/v1/web/share/<id>` (HTML) and
  `/d/<id>/card.png` (the 1200x630 Open Graph image, rendered by the share-card Chromium and
  cached a week in Redis). `noindex` - dreams are private and thin content. They show the title,
  the reading and the symbols, **never the dream text**.

## Limits and cost

- `WEB_INTERPRET_PER_DAY` (3) per browser - an anonymous `deviceId` the page keeps in
  localStorage - and `WEB_INTERPRET_PER_IP_PER_DAY` (10) per IP, UTC days, in Redis. Counted
  before the model call, refunded when it fails. Over it: `429 LIMIT_REACHED`.
- Cloudflare Turnstile once `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` are set
  (`403 BOT_CHECK_FAILED` without a valid token); until then the daily limits are the only gate.
- The same model as the app (Gemini 3.6 Flash, Google first, kie.ai fallback) with a smaller
  prompt (`prompts/web-interpret/v1.md`, `PROMPT_VERSION_WEB_INTERPRET`); usage is recorded as
  `ai_usage.kind = web_interpret`, so `pnpm ai:cost` shows it apart from the app. No image is
  generated - the blurred preview is a stock sky picture.

## Safety and privacy

- The prompt's safety rule and the crisis patterns of the app (`looksLikeCrisis`): with
  `safetyFlag` the page shows a support block (988 in the US, Samaritans 116 123 in the UK and
  Ireland, findahelpline.com elsewhere) instead of a reading, and the result cannot be shared.
- `web_interpretations`: the dream and the result are encrypted like the app's dreams, the
  browser is a hash, the row is deleted after 90 days (retention sweep); share links die with it.
- `web_leads`: emails from "Send to my phone" (desktop) and the Android waitlist. The App Store
  link or the waitlist confirmation goes out at once (Resend, at most once per address and purpose
  in ten minutes, 5 forms per IP an hour). Marketing emails only to `marketingConsent = true`.
  Addresses are never logged and never sent to analytics.

## Calls to action

By device: iPhone - the App Store button (`ct=web_interpreter`); desktop - a QR code
(`ct=web_interpreter_qr`, generated at build) and "Send to my phone" (`ct=web_email` in the
email); Android - the waitlist. Tapping a locked part goes to the App Store on iPhone
(`ct=web_interpreter_locked`) and to the call to action elsewhere.

## Analytics

The page sends `interpret_submit`, `result_view`, `locked_lens_click`, `appstore_click`,
`email_submit` to `POST /v1/web/events`; the API forwards them to PostHog under
`web_<device hash>` with the platform (and which locked part or call to action). The key metric:
`appstore_click` per `result_view`.
