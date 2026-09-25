#!/usr/bin/env bash
# Nightly database backup of one stage (BE-12.4), run by dreamer-deploy's cron:
#   15 3 * * *  /srv/dreamer/prod/src/deploy/backup.sh prod >> /srv/dreamer/prod/backups/backup.log 2>&1
#
# 1. pg_dump (custom format) inside the stage's Postgres container;
# 2. the dump is read back (pg_restore --list) before it counts as a backup;
# 3. 14 days are kept on the server;
# 4. a copy goes to R2, encrypted, when BACKUP_R2_BUCKET is set;
# 5. `backup:last` in the stage's Redis records the success - the worker's
#    health check alerts when it grows older than ALERT_BACKUP_MAX_AGE_H, so a
#    cron that silently stopped is noticed within a day.
#
# Dream texts and notes are already ciphertext in the database (ENCRYPTION_KEY);
# the R2 copy is encrypted as a whole for everything else (emails, names).
set -euo pipefail

STAGE="${1:?stage}"
ROOT="${DEPLOY_ROOT:-/srv/dreamer}"
DIR="$ROOT/$STAGE"
ENV_FILE="${ENV_FILE:-$DIR/.env}"
BACKUPS="${BACKUP_DIR:-$DIR/backups}"
PG="${PG_CONTAINER:-dreamer-$STAGE-postgres}"
REDIS="${REDIS_CONTAINER:-dreamer-$STAGE-redis}"
KEEP_DAYS="${KEEP_DAYS:-14}"
AWS_CLI_IMAGE="${AWS_CLI_IMAGE:-amazon/aws-cli:2.27.50}"

log() { echo "[backup $STAGE $(date -u +%FT%TZ)] $*"; }
# A value from the env file, for this process only - never printed.
env_value() { grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2- || true; }

umask 077
mkdir -p "$BACKUPS"
started=$SECONDS
PG_USER="$(env_value POSTGRES_USER)"
NAME="dreamer-$STAGE-$(date -u +%Y%m%dT%H%MZ).dump"
FILE="$BACKUPS/$NAME"

docker exec "$PG" pg_dump -U "$PG_USER" -d dreamer --format=custom --compress=6 >"$FILE.partial"
# A dump that cannot be listed is not a backup.
docker exec -i "$PG" pg_restore --list <"$FILE.partial" >/dev/null
mv "$FILE.partial" "$FILE"
size=$(du -h "$FILE" | cut -f1)
log "dumped $NAME ($size)"

find "$BACKUPS" -name "dreamer-$STAGE-*.dump" -mtime +"$((KEEP_DAYS - 1))" -delete
find "$BACKUPS" -name '*.partial' -mmin +60 -delete

BUCKET="$(env_value BACKUP_R2_BUCKET)"
if [ -n "$BUCKET" ]; then
  PASSPHRASE="$(env_value BACKUP_PASSPHRASE)"
  [ -n "$PASSPHRASE" ] || { log "BACKUP_R2_BUCKET is set without BACKUP_PASSPHRASE"; exit 1; }
  BACKUP_PASSPHRASE="$PASSPHRASE" openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
    -pass env:BACKUP_PASSPHRASE -in "$FILE" -out "$FILE.enc"
  # Keys reach the container through its environment, never its command line.
  AWS_ACCESS_KEY_ID="$(env_value BACKUP_R2_ACCESS_KEY_ID)" \
    AWS_SECRET_ACCESS_KEY="$(env_value BACKUP_R2_SECRET_ACCESS_KEY)" \
    docker run --rm -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION=auto \
    -v "$BACKUPS:/backups:ro" "$AWS_CLI_IMAGE" \
    s3 cp "/backups/$NAME.enc" "s3://$BUCKET/$STAGE/$NAME.enc" \
    --endpoint-url "$(env_value R2_ENDPOINT)" --only-show-errors
  rm -f "$FILE.enc"
  log "copied to R2 ($BUCKET/$STAGE/)"
else
  log "no BACKUP_R2_BUCKET - kept on this server only"
fi

docker exec "$REDIS" redis-cli SET backup:last "$(($(date +%s) * 1000))" >/dev/null
log "done in $((SECONDS - started)) s"
