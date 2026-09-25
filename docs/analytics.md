# Analytics

One tracking plan for the app, the API and the integrations: `packages/shared/src/api/tracking.ts`,
rendered to `docs/tracking-plan.md` (`pnpm contract`). The rule: no personal content in any event

- dream texts, titles, notes, emails, names and tokens are never properties
  (`FORBIDDEN_PROPERTY_KEYS`, enforced by `analyticsProperties()`).

## Server events (BE-09.2)

`AnalyticsService` is the only way the API sends analytics: it accepts only the server events of
the plan, validates their properties against it and drops (and logs) anything else - a bad event
never reaches PostHog and never fails the request that caused it.

- Sink: PostHog through `posthog-node` when `POSTHOG_KEY` is set (`POSTHOG_HOST`, default EU);
  otherwise a debug log. Batched, flushed on shutdown, GeoIP off (the server's IP would place
  everyone in the data centre).
- `distinct_id` is the user id - the same id the app identifies with, so client and server
  events make one timeline per person.
- Person property `paywall_variant` (`$set`), set at sign-up.

| Event                                           | Sent from                                      |
| ----------------------------------------------- | ---------------------------------------------- |
| `user_signed_up`, `user_signed_in`              | sign-in (Apple, email link)                    |
| `dream_created`                                 | `POST /v1/dreams`                              |
| `interpretation_ready`, `interpretation_failed` | the interpret worker                           |
| `image_ready`, `image_failed`                   | the dream-image worker                         |
| `audio_ready`, `audio_failed`                   | the tts worker                                 |
| `subscription_changed`                          | RevenueCat webhooks                            |
| `limit_reached`                                 | the free tier and the daily AI limits          |
| `push_sent`                                     | the push worker                                |
| `account_deleted`                               | account deletion (before the person is erased) |

Revenue events (`trial_started`, `subscription_purchased`, ...) come from RevenueCat's own
PostHog integration, and install attribution from the MMP - see the plan's owners.
