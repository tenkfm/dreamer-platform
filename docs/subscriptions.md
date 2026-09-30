# Subscriptions

RevenueCat is the source of truth for access (entitlement `premium`). The app buys through
StoreKit and configures Purchases with `appUserID` = our user id; the API mirrors RevenueCat's
view in `subscriptions` and checks it on premium endpoints.

## The RevenueCat project (set up through API v2, 2026-09-30)

Project `dreamerapp` (`proj1d74a43f`):

| What        | Value                                                                                                                                                                                     |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entitlement | `premium` ("Dreamer Premium") - the one the API checks                                                                                                                                    |
| Apps        | "Dreamer iOS" (App Store, `com.braincode.dreamer.io`) and RevenueCat's Test Store                                                                                                         |
| Products    | `dreamer.yearly` (P1Y) and `dreamer.weekly` (P1W) in both apps, all attached to `premium`                                                                                                 |
| Offering    | `dreamer` (current): package `$rc_annual` -> yearly, `$rc_weekly` -> weekly                                                                                                               |
| Webhook     | "Dreamer staging API" -> `https://staging-api.dreamerapp.io/v1/webhooks/revenuecat`, all apps and events, the stage's `REVENUECAT_WEBHOOK_AUTH`; a test delivery arrived and was accepted |

Onboarding leftovers (entitlement `dreamerapp_pro`, products `yearly`/`monthly`/`lifetime`,
offering `default`) are untouched and unused.

App Store Connect (set up through its API, 2026-10-01): app 6817921054 "Dreamer: Dream Meaning &
Diary", subscription group "Dreamer Premium" with `dreamer.yearly` ($39.99, 1-week free trial) and
`dreamer.weekly` ($6.99), priced in all 175 territories (Apple's equalized prices from the US
price), English localization and review notes. Still to do by hand: the In-App Purchase Key
(`.p8`, App Store Connect -> Users and Access -> Integrations -> In-App Purchase) uploaded to the
"Dreamer iOS" app in RevenueCat, the Paid Apps agreement, and a paywall screenshot for review.
The production webhook goes in when production exists.

## Webhook (BE-06.1)

`POST /v1/webhooks/revenuecat`

Setup in RevenueCat (Project settings -> Integrations -> Webhooks), done by Tony:

- URL: `https://api.<domain>/v1/webhooks/revenuecat` (staging: `staging-api.<domain>`).
- Authorization header: a long random value; the same value goes to `REVENUECAT_WEBHOOK_AUTH`
  (compared verbatim, constant time). Without it every delivery is refused with 401.
- Environment: both sandbox and production - App Review buys in the sandbox of the
  production app, so sandbox events must grant access too. `subscriptions.environment` shows
  which one.

Processing, one transaction per event:

1. The event goes into `revenuecat_events` first; its id is the primary key, so a redelivery
   (even two at once) answers `duplicate` and changes nothing. Subscriber attributes are not
   stored - they may hold the email.
2. The user: `app_user_id`, then `original_app_user_id`, then the aliases - the first that is
   one of our users. None -> `unknown_user` (anonymous purchase, deleted account).
3. A per-user advisory lock, then the state machine (`src/subscriptions/subscription-state.ts`).
   An event older than the last applied one (`lastEventAt`) is `stale`.
4. `subscription_changed` goes to analytics for each changed user.

The answer is always 200 once authorized and well-formed: any other status makes RevenueCat
retry for days. The body (`{ outcome }`) is for debugging.

| Event                                                           | Status after                                           |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| `INITIAL_PURCHASE`                                              | `trialing` (period type TRIAL) or `active`             |
| `RENEWAL`                                                       | `active` (a trial conversion too), new `expiresAt`     |
| `UNCANCELLATION`                                                | `trialing` / `active`, auto-renew on                   |
| `CANCELLATION`                                                  | `cancelled`, auto-renew off, access until `expiresAt`  |
| `CANCELLATION` + `CUSTOMER_SUPPORT`                             | refund: `expired` at once                              |
| `REFUND_REVERSED`                                               | `active` again                                         |
| `BILLING_ISSUE`                                                 | `gracePeriod` until the grace end, else `billingIssue` |
| `EXPIRATION`                                                    | `expired`                                              |
| `PRODUCT_CHANGE`                                                | ignored - the next `RENEWAL` carries the new product   |
| `TRANSFER`                                                      | old owners `none`, the new one takes over their state  |
| `SUBSCRIPTION_EXTENDED`                                         | `active`, new `expiresAt`                              |
| `TEMPORARY_ENTITLEMENT_GRANT`                                   | `active`, never renews                                 |
| `TEST`, `NON_RENEWING_PURCHASE`, `SUBSCRIPTION_PAUSED`, unknown | ignored (journaled)                                    |
| another entitlement than `premium`                              | ignored                                                |

Premium (`isPremiumStatus` in `@dreamer/shared`): `trialing`, `active`, `gracePeriod`, and
`cancelled` until `expiresAt`. `billingIssue` and `expired` are not premium.

## Premium check (BE-06.2)

`PremiumService.isPremium(userId)`:

1. The `subscriptions` row (kept by the webhooks). Premium -> done, no network.
2. Otherwise RevenueCat's REST API v2 (`GET /projects/:project/customers/:id` and its
   `/subscriptions`; `REVENUECAT_API_KEY` with "Customer information: Read & Write",
   `REVENUECAT_PROJECT_ID`): right after a purchase the app is faster than the webhook. The
   premium subscription that gives access decides (status, store, plan from the product's store
   identifier, renewal); a premium entitlement without a subscription (a grant, a lifetime)
   counts as active. A premium answer is written to the table without `lastEventAt`, so the
   webhooks that follow still apply in order.
3. Every REST answer - yes or no - is cached in Redis for 60 s (`rc:customer:<userId>`), so a
   free user's requests do not each call RevenueCat. A webhook that changes the user drops the
   cache. RevenueCat down: the table decides, nothing is cached.

Without the secret key the table alone decides (development, tests).

- `@RequiresPremium()` on a route: `PremiumGuard` (global, after the JWT guard) answers
  `402 PREMIUM_REQUIRED`.
- `POST /v1/dreams` checks it in the service, next to the free tier (BE-06.3).
- `GET /v1/subscription` - status, plan, store, expiry, auto-renew and the free
  interpretations left; the app calls it after a purchase and on launch.

## Free tier and the paywall experiment (BE-06.3)

A/B test from the product board (US-03, US-13), experiment `paywall-free-interpretation`:

| Variant   | Free interpretations | The app shows the paywall       |
| --------- | -------------------: | ------------------------------- |
| `hard`    |                    0 | before the first interpretation |
| `oneFree` |                    1 | after the first interpretation  |

- Assigned once, at sign-up (`users.abVariant`): `PAYWALL_ONE_FREE_PERCENT` % of new users get
  `oneFree`, the rest `hard` (default 0 - hard paywall for everyone until the test starts).
  An account older than the experiment gets its variant on first use. It never changes: a user
  who has seen one paywall must not see the other.
- Visible in PostHog: the person property `paywall_variant` (set at sign-up), and
  `paywallVariant` on `user_signed_up`, `dream_created` (with `free`) and `limit_reached`. Every
  funnel can be broken down by it. When PostHog is connected (BE-09.2) the split can move to a
  PostHog feature flag with the same variant keys; the stored variant stays the source for
  users already assigned.
- `GET /v1/subscription` tells the app its `paywallVariant` and `freeInterpretationsLeft`.
- `POST /v1/dreams` without premium takes a free interpretation (`freeInterpretationsUsed`,
  atomically - two dreams at once cannot both take the last one) or answers
  `402 PREMIUM_REQUIRED` with `{ paywallVariant, freeInterpretationsLeft: 0 }`. A replayed POST
  takes nothing; if the dream is not created after all (daily limit, a race), the free
  interpretation is given back. A retry of a failed interpretation is free.
