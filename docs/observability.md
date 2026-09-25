# Logs, alerts and health

## Logs

JSON lines (pino) - pretty in development. Every request line carries `x-request-id` (taken
from the client when it sends a sane one, echoed in the response - quote it in support). Every
line written inside a queue job carries `queue`, `jobName`, `jobId` and `attempt` (an
AsyncLocalStorage set by `QueueService` around each job, added by pino's `mixin`).

Never logged: request bodies, dream texts, notes, emails, tokens (`REDACTED_PATHS`), job data.

## Health check and alerts (BE-09.3)

A `monitor` queue job every 5 minutes (worker process) measures the last `ALERT_WINDOW_MIN`
minutes (default 15) and alerts past these thresholds:

| Signal                  | Rule (env)                                                                                                          | Default                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Failed jobs of a queue  | share of finished jobs `ALERT_FAILED_SHARE`, with at least `ALERT_MIN_JOBS`                                         | 5%, 5                      |
| A failing AI provider   | share of its calls `ALERT_PROVIDER_FAILED_SHARE` (the fallback can hide it from users)                              | 20%                        |
| Slow interpretations    | p95 over `ALERT_P95_INTERPRET_MS`                                                                                   | 30 s                       |
| AI spend of the UTC day | over `ALERT_DAILY_COST_USD`                                                                                         | off (0)                    |
| Last nightly backup     | older than `ALERT_BACKUP_MAX_AGE_H` hours, or none recorded (`backup:last` in Redis, written by `deploy/backup.sh`) | off (0); 26 on the servers |

A broken LLM shows up as failing provider calls at the next check, within 5 minutes - before
dreams start failing. Each problem is sent at most once an hour (`alert:sent:<key>` in Redis).

Channel: Telegram (`ALERTS_TELEGRAM_BOT_TOKEN`, `ALERTS_TELEGRAM_CHAT_ID`), else an email
(`ALERTS_EMAIL`, through Resend), and always an error line in the logs. Alerts carry numbers
only - no user ids, emails or dreams.

## Dashboard

In the admin: **AI usage -> Health** (`/admin/reports/health`: the same measurements against the
thresholds, and what would alert now) and **Cost report** (`/admin/reports/ai-cost`: cost per
user, per day and kind, per paying user). Product metrics live in PostHog (BE-09.4).
