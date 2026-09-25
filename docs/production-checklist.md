# Production readiness checklist (BE-12.5)

The gate before the first production deploy (TestFlight and App Review, US-08). Every line says
how it is verified. **[x]** = done and verified in the repo or locally; **[ ]** = waits on Tony
(keys, accounts, the server) or on staging. State on 2026-09-25.

Production is deployed only after Tony's explicit yes: the `production` environment's approval in
GitHub, or `deploy/deploy.sh prod --confirm-prod` by hand.

## 1. Staging smoke with real providers

Run after staging is up (BE-12.2, BE-12.3) and the provider keys are in its `.env`:

```bash
# from outside, read-only: TLS, redirect, HSTS, AASA, webhooks and admin closed, body limit
SMOKE_BASE_URL=https://staging-api.<domain> pnpm --filter @dreamer/api smoke:edge
# the whole journey with real providers, on a test account with a sandbox purchase
E2E_BASE_URL=https://staging-api.<domain> E2E_REFRESH_TOKEN=<test account> \
  pnpm --filter @dreamer/api e2e:journey
```

- [x] Both scripts pass locally through the real edge nginx config (rendered template, TLS with
      a throwaway certificate, API and worker behind it): edge 11 of 11 including the event
      stream (first event after 21 ms - not buffered), journey 13 of 13 in 4 s. The nginx access
      log carried no query strings (no `?secret=`, `?token=`, `?q=`).
- [ ] `smoke:edge` against staging (also runs after every staging deploy in `deploy.yml`).
- [ ] Journey against staging with real providers, each confirmed on the provider's side:
  - [ ] LLM (kie.ai, Gemini fallback): interpretation ready, cost in `ai_usage`, eval passed (BE-03.5).
  - [ ] kie.ai image: callback reaches `https://staging-api.<domain>/v1/webhooks/kie`, image in R2,
        served from the media domain.
  - [ ] Voice-over (kie.ai / ElevenLabs): audio in R2, word timings.
  - [ ] Resend: the sign-in email arrives from the verified domain and opens the app (universal link).
  - [ ] RevenueCat sandbox: purchase, renewal, cancellation, refund reach the webhook within a
        minute (`GET /v1/subscription`).
  - [ ] APNs sandbox: a push reaches the test device within 5 s and opens the dream.
  - [ ] Sign in with Apple on a device; account deletion revokes the Apple grant and deletes the
        RevenueCat subscriber and the PostHog person (`account_deletions.steps` all `done`).
  - [ ] PostHog: server events arrive; the Gate 1 dashboard fills (docs/gate1.md).

## 2. Secrets

- [x] The API refuses to start in production without `DIRECT_URL`, `ENCRYPTION_KEY`,
      `KIE_CALLBACK_SECRET`, `REVENUECAT_WEBHOOK_AUTH`, `ADMIN_SESSION_SECRET` (env schema, tested).
- [x] `deploy/check-env.sh` runs before every deploy: mode 600, every required name set,
      printing names only.
- [x] gitleaks over the whole history in CI; `.env*` ignored; `deploy/env.example` has names only.
- [ ] Prod `.env` written on the server from the password manager: new values, none shared with
      staging (`JWT_SECRET`, `ENCRYPTION_KEY`, webhook secrets, admin password).
- [ ] `ENCRYPTION_KEY` and `BACKUP_PASSPHRASE` also in the password manager - without them the
      backups cannot be read.
- [ ] Provider keys: kie.ai, Google AI Studio, ElevenLabs, Resend, RevenueCat, APNs `.p8`,
      Sign in with Apple `.p8`, PostHog, R2 tokens per bucket (the blockers in PROGRESS.md).

## 3. Migrations

- [x] Applied by the one-shot `dreamer-migrate` before the API and the worker start; a failed
      migration stops the deploy with the old containers serving (checked locally).
- [x] Rule: every migration works with the previous release (a rollback swaps the image only).
- [x] Runbook for a failed migration (`migrate resolve --rolled-back`) - docs/deployment.md.
- [ ] First `migrate deploy` on staging, then on prod (part of the first deploy).
- [ ] Library content seeded on prod (`db:seed-library`) - only on Tony's command, after the texts
      are proofread (BE-07.1).

## 4. Backups

- [x] Nightly `pg_dump` per stage, verified, 14 days on the server, encrypted copy to R2;
      weekly restore check; alert after 26 h without a backup (BE-12.4).
- [x] Restore measured locally: 200k dreams - check 9 s, full replace 18 s (RTO under a minute).
- [ ] `dreamer-backups` bucket and token; crontab installed; first backup and
      `restore.sh staging latest` on staging; restore time recorded again there.

## 5. Alerts and monitoring

- [x] Health check every 5 minutes: failed jobs per queue, failing AI providers, interpretation
      p95, daily AI spend, backup age; each alert at most once an hour (docs/observability.md).
- [x] Logs: JSON with request ids and job context; dream text, notes, emails and tokens never
      logged (redaction tested); nginx logs paths without query strings.
- [ ] `ALERTS_TELEGRAM_BOT_TOKEN` / `ALERTS_TELEGRAM_CHAT_ID` (or `ALERTS_EMAIL`) on both stages;
      a test alert received.
- [ ] `ALERT_DAILY_COST_USD` set from the expected spend (docs/ai.md cost report).
- [ ] An external uptime check on `https://api.<domain>/health` (as Creogen's).

## 6. Limits and abuse

- [x] Per-IP throttle (`THROTTLE_PER_MINUTE`, 120), tighter on sign-in; per-user AI limits per
      local day with 429 + `resetAt`; paywall on AI routes (tests).
- [x] Request body 1 MB at the edge, audio only through presigned R2 URLs; webhooks
      authenticated (smoke-checked).
- [x] App Attest verification in `log` mode (BE-10.4).
- [ ] After a week of `log` without false failures on real devices: `APP_ATTEST_MODE=enforce`.
- [ ] Load test repeated against staging (BE-11.3: 200 RPS reads, 50 interpretations at once).

## 7. Domains, TLS, links

- [x] Edge nginx template (DNS-only host, TLS, SSE unbuffered, AASA), `nginx -t` clean for both stages.
- [ ] Domain chosen; `api.` and `staging-api.` DNS-only records; certificates issued; renewal
      timer tested (`certbot renew --dry-run`).
- [ ] Media domains on the R2 buckets; `R2_PUBLIC_BASE_URL` per stage.
- [ ] `APPLE_TEAM_ID` set; AASA answers 200 as JSON (`smoke:edge`); Apple's CDN has it
      (`app-site-association.cdn-apple.com/a/v1/api.<domain>`); the iOS entitlement lists
      `applinks:api.<domain>`.
- [ ] RevenueCat and kie.ai webhooks pointed at each stage's host.

## 8. App Store requirements the backend carries

- [x] Account deletion in the app, complete: rows, files, Apple grant, RevenueCat, PostHog
      (5.1.1(v); tests and the journey).
- [x] Data export (`GET /v1/me/export`) and the retention sweep (docs/security.md).
- [x] Sign in with Apple alongside email sign-in.
- [ ] Privacy policy lists the processors in docs/security.md (Tony / legal).

## 9. Deploy and rollback

- [x] One command: `deploy/deploy.sh <stage>`; staging on push to main, prod behind approval.
- [x] Rollback to the previous image on a failed health check (checked locally: 7 s).
- [ ] `setup-server.sh` run; GitHub environments and secrets set; branch protection on `main`.
- [ ] First staging deploy under 5 minutes (locally 120 s cold, 36 s warm).

## 10. Documentation

- [x] docs/deployment.md (stages, nginx, R2, env, deploy, backups, restore), docs/security.md,
      docs/observability.md, docs/testing.md, openapi.yaml.
- [ ] BE-13: README (running it in 30 minutes), architecture, API guide, incident runbook.

## Sign-off

|                                          | who  | date |
| ---------------------------------------- | ---- | ---- |
| Staging smoke with real providers passed |      |      |
| Checklist complete                       |      |      |
| Production deploy approved               | Tony |      |
