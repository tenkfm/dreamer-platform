#!/usr/bin/env bash
# Checks a stage's server env file before a deploy (BE-12.2): mode 600, and
# every name the stack needs has a value. Prints names only, never values.
#   deploy/check-env.sh /srv/dreamer/prod/.env
set -euo pipefail
FILE="${1:?usage: check-env.sh <env file>}"
[ -f "$FILE" ] || { echo "No env file at $FILE"; exit 1; }

mode=$(stat -c '%a' "$FILE" 2>/dev/null || stat -f '%Lp' "$FILE")
[ "$mode" = "600" ] || { echo "$FILE must be mode 600 (is $mode)"; exit 1; }

REQUIRED=(
  NODE_ENV APP_URL APP_LINK_BASE_URL
  POSTGRES_USER POSTGRES_PASSWORD DB_USER DB_PASSWORD READONLY_PASSWORD
  DATABASE_URL DIRECT_URL REDIS_URL
  JWT_SECRET ENCRYPTION_KEY KIE_CALLBACK_SECRET KIE_CALLBACK_URL REVENUECAT_WEBHOOK_AUTH
  ADMIN_SESSION_SECRET ADMIN_BASIC_AUTH_USER ADMIN_BASIC_AUTH_PASSWORD
  R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET R2_ENDPOINT R2_PUBLIC_BASE_URL
)
missing=()
for name in "${REQUIRED[@]}"; do
  # A name counts only with a non-empty value; the value itself is never echoed.
  grep -Eq "^${name}=.+" "$FILE" || missing+=("$name")
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "Missing or empty in $FILE: ${missing[*]}"
  exit 1
fi
echo "$FILE: ok (${#REQUIRED[@]} names set, mode 600)"
