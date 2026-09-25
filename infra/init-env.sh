#!/usr/bin/env bash
# First-run .env (BE-13.1): .env.example plus freshly generated local secrets.
# Values are written, never printed. Refuses to touch an existing .env.
set -euo pipefail
cd "$(dirname "$0")/.."
[ ! -e .env ] || { echo ".env already exists - left as it is."; exit 1; }

rand() { openssl rand -"$1" "$2" | tr -d '\n'; }
set_value() {
  # `|` as the sed delimiter: base64 values may contain `/`.
  sed -i.bak "s|^$1=.*|$1=$2|" .env && rm -f .env.bak
}

umask 077
cp .env.example .env
set_value JWT_SECRET "$(rand hex 32)"
set_value ENCRYPTION_KEY "$(rand base64 32)"
set_value KIE_CALLBACK_SECRET "$(rand hex 24)"
set_value REVENUECAT_WEBHOOK_AUTH "Bearer $(rand hex 24)"
set_value ADMIN_SESSION_SECRET "$(rand hex 32)"
set_value ADMIN_BASIC_AUTH_USER admin
set_value ADMIN_BASIC_AUTH_PASSWORD "$(rand hex 12)"
echo "Wrote .env (mode 600) with local secrets. Provider keys stay empty: those clients run on mocks."
