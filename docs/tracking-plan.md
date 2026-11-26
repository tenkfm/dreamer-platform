# Tracking plan

Generated from `packages/shared/src/api/tracking.ts` by `pnpm contract` - do not edit by hand.

Owners: **client** = the iOS app, **server** = this API (PostHog, `distinct_id` = user id, the same id
the app identifies with), **revenuecat** / **mmp** = sent by the integration, not by our code.

Rule: no personal content in any event - dream texts, titles, notes, emails, names and tokens are
never properties (`FORBIDDEN_PROPERTY_KEYS`, enforced by `analyticsProperties()`).

| Event | Owner | Destinations | Properties | Meaning |
| --- | --- | --- | --- | --- |
| `app_installed` | mmp | posthog, meta, tiktok | - | First open attributed by the MMP; campaign and creative become person properties (utm_*). |
| `onboarding_step_viewed` | client | posthog | `step` | An onboarding screen was shown. |
| `quiz_answered` | client | posthog | `question`, `answer` | A quiz question was answered. |
| `paywall_viewed` | client | posthog, mmp | `placement`, `variant` | The paywall was shown. |
| `plan_selected` | client | posthog | `plan` | A plan card was selected on the paywall. |
| `purchase_started` | client | posthog | `plan` | The StoreKit purchase sheet was opened. |
| `sign_in_started` | client | posthog | `method` | A sign-in method was chosen. |
| `user_signed_up` | server | posthog, mmp | `method`, `paywallVariant` | An account was created (first sign-in); the paywall variant is assigned here. |
| `user_signed_in` | server | posthog | `method` | An existing account signed in. |
| `account_deleted` | server | posthog | - | The user deleted the account (sent before the person is erased). |
| `record_started` | client | posthog | - | The record screen started listening. |
| `record_finished` | client | posthog | `seconds`, `input` | The user finished telling a dream. |
| `details_submitted` | client | posthog | `skipped`, `emotionsCount` | The details sheet was submitted or skipped. |
| `dream_created` | server | posthog | `hasDetails`, `emotions`, `textLength`, `viaStt`, `free`, `paywallVariant` | A dream was accepted and queued for interpretation. |
| `interpretation_ready` | server | posthog | `latencyMs`, `provider`, `model`, `promptVersion`, `costUsd`, `usedFallback`, `safetyFlag`, `mainLens`, `researchSources`, `questionRounds` | The interpretation was written. |
| `dream_questions_asked` | server | posthog | `round`, `questions` | The research reading asked the person questions before reading the dream (BE-17). Counts only - never the questions. |
| `dream_questions_answered` | server | posthog | `round`, `asked`, `answered` | The person answered (or skipped) the questions of a round. |
| `interpretation_failed` | server | posthog | `errorCode`, `provider`, `attempts` | The interpretation failed after its retries. |
| `image_ready` | server | posthog | `latencyMs`, `model`, `costUsd`, `regeneration` | The dream image was generated. |
| `image_failed` | server | posthog | `model`, `reason` | The dream image failed. |
| `audio_ready` | server | posthog | `lens`, `latencyMs`, `costUsd` | A lens voice-over was generated (ElevenLabs). |
| `audio_failed` | server | posthog | `lens`, `reason` | A lens voice-over failed on both providers; the app reads it with the system voice. |
| `interpretation_viewed` | client | posthog | `lens` | The interpretation screen was opened. |
| `lens_promoted` | client | posthog | `from`, `to` | An alternative lens was made the main one. |
| `read_aloud_played` | client | posthog | `lens`, `fallback` | Listen was tapped and playback started (fallback: the system voice read it). |
| `read_aloud_completed` | client | posthog | `lens`, `fallback`, `listenedPct` | Playback reached the end, or stopped: how much was listened to. |
| `read_aloud_fallback` | client | posthog | `lens`, `reason` | The app switched to the system voice (AVSpeechSynthesizer). |
| `dream_shared` | client | posthog | `target` | The share card or image was shared or saved. |
| `journal_opened` | client | posthog | - | The journal tab was opened. |
| `library_symbol_opened` | client | posthog | `slug` | A library symbol was opened. |
| `push_sent` | server | posthog | `type` | A push notification was sent. |
| `push_opened` | client | posthog | `type` | The app was opened from a push. |
| `subscription_changed` | server | posthog | `status`, `plan`, `store`, `rcEvent`, `isTrial` | The subscription state changed (from a RevenueCat webhook). |
| `trial_started` | revenuecat | posthog, mmp, meta, tiktok | - | Trial started (RevenueCat integration; Meta/TikTok via the MMP). Revenue events carry price and currency. |
| `subscription_purchased` | revenuecat | posthog, mmp, meta, tiktok | - | First paid period (trial converted or direct purchase). |
| `subscription_renewed` | revenuecat | posthog, mmp | - | A renewal was charged. |
| `subscription_cancelled` | revenuecat | posthog | - | Auto-renew was turned off. |
| `ad_spend_recorded` | server | posthog | `network`, `campaign`, `creative`, `spendUsd`, `date` | A day of ad spend of one campaign, imported from the network (distinct id "dreamer-marketing"); the C of CAC on the Gate 1 dashboard. |
| `interpret_submit` | server | posthog | `platform` | A visitor asked the web interpreter for an interpretation. |
| `result_view` | server | posthog | `platform` | The web interpretation was shown. |
| `locked_lens_click` | server | posthog | `platform`, `locked` | A visitor tapped a locked part of the web result (another lens, the image, voice, journal). |
| `appstore_click` | server | posthog | `platform`, `cta` | A visitor of the site followed an App Store link (button, QR code, locked part, share page). |
| `email_submit` | server | posthog | `platform`, `cta` | A visitor left an email: "Send to my phone" or the Android waitlist. |
| `limit_reached` | server | posthog | `limit`, `paywallVariant` | A free or anti-abuse limit refused a request. |

## Person properties (server)

| Property | Values |
| --- | --- |
| `paywall_variant` | `hard`, `oneFree` |
