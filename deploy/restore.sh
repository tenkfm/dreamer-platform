#!/usr/bin/env bash
# Restores a stage's backup (BE-12.4).
#
#   deploy/restore.sh prod latest                  # check: into a scratch database, counted, dropped
#   deploy/restore.sh prod <file.dump|file.enc>    # the same with a given file
#   deploy/restore.sh prod <file> --keep           # leave dreamer_restore_check for a look
#   deploy/restore.sh prod <file> --replace        # over the live database - api and worker stop
#
# The check is safe to run any time and is what the weekly cron runs. --replace
# is the disaster path: on prod only after Tony's explicit yes, and it asks
# for the stage name to be typed unless RESTORE_CONFIRM=<stage> is set.
# A .enc file (the R2 copy) is decrypted with BACKUP_PASSPHRASE from the env file.
set -euo pipefail

STAGE="${1:?stage}"
SOURCE="${2:?a dump file, or latest}"
shift 2
MODE=check
KEEP=false
for arg in "$@"; do
  case "$arg" in
    --replace) MODE=replace ;;
    --keep) KEEP=true ;;
    *) echo "Unknown option $arg"; exit 1 ;;
  esac
done

ROOT="${DEPLOY_ROOT:-/srv/dreamer}"
DIR="$ROOT/$STAGE"
ENV_FILE="${ENV_FILE:-$DIR/.env}"
BACKUPS="${BACKUP_DIR:-$DIR/backups}"
PG="${PG_CONTAINER:-dreamer-$STAGE-postgres}"
SCRATCH=dreamer_restore_check

log() { echo "[restore $STAGE $(date -u +%FT%TZ)] $*"; }
env_value() { grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2- || true; }
PG_USER="$(env_value POSTGRES_USER)"
psql_() { docker exec -i "$PG" psql -U "$PG_USER" -v ON_ERROR_STOP=1 -qAt "$@"; }

if [ "$SOURCE" = latest ]; then
  SOURCE=$(ls -1t "$BACKUPS"/dreamer-"$STAGE"-*.dump 2>/dev/null | head -1 || true)
  [ -n "$SOURCE" ] || { log "no backups in $BACKUPS"; exit 1; }
fi
[ -f "$SOURCE" ] || { log "no file $SOURCE"; exit 1; }

started=$SECONDS
umask 077
WORK="$(mktemp -d)"
STOPPED=false
cleanup() {
  rm -rf "$WORK"
  docker exec "$PG" rm -f /tmp/restore.dump >/dev/null 2>&1 || true
  # Whatever failed after the stop, the stage does not stay down.
  if [ "$STOPPED" = true ]; then
    docker start "dreamer-$STAGE-pgbouncer" "dreamer-$STAGE-api" "dreamer-$STAGE-worker" >/dev/null || true
  fi
}
trap cleanup EXIT
DUMP="$SOURCE"
if [[ "$SOURCE" == *.enc ]]; then
  BACKUP_PASSPHRASE="$(env_value BACKUP_PASSPHRASE)" openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -pass env:BACKUP_PASSPHRASE -in "$SOURCE" -out "$WORK/restore.dump"
  DUMP="$WORK/restore.dump"
fi
log "restoring $(basename "$SOURCE") ($(du -h "$DUMP" | cut -f1)) - $MODE"
# Inside the container: pg_restore can then load tables in parallel.
docker cp -q "$DUMP" "$PG:/tmp/restore.dump"

counts() {
  psql_ -d "$1" -c "SELECT (SELECT count(*) FROM users) || ' users, ' ||
    (SELECT count(*) FROM dreams) || ' dreams, ' ||
    (SELECT count(*) FROM interpretations) || ' interpretations, ' ||
    (SELECT count(*) FROM subscriptions) || ' subscriptions, ' ||
    (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL) || ' migrations'"
}

if [ "$MODE" = check ]; then
  psql_ -d postgres -c "DROP DATABASE IF EXISTS $SCRATCH" -c "CREATE DATABASE $SCRATCH"
  docker exec "$PG" pg_restore -U "$PG_USER" -d "$SCRATCH" --jobs=4 --exit-on-error /tmp/restore.dump
  restored=$(counts "$SCRATCH")
  log "restored: $restored"
  log "live now: $(counts dreamer)"
  [ "$KEEP" = true ] || psql_ -d postgres -c "DROP DATABASE $SCRATCH"
  log "check done in $((SECONDS - started)) s"
  exit 0
fi

# --replace
if [ "${RESTORE_CONFIRM:-}" != "$STAGE" ]; then
  read -r -p "This replaces the $STAGE database with $(basename "$SOURCE"). Type the stage name: " answer
  [ "$answer" = "$STAGE" ] || { log "not confirmed"; exit 1; }
fi
log "stopping api, worker, pgbouncer"
STOPPED=true
docker stop "dreamer-$STAGE-api" "dreamer-$STAGE-worker" "dreamer-$STAGE-pgbouncer" >/dev/null
# Anyone else still connected (a read-only analytics session) would block the rename.
psql_ -d postgres -c "SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity
  WHERE datname = 'dreamer' AND pid <> pg_backend_pid()" >/dev/null
# The live database is kept under another name until the restore is proven.
aside="dreamer_before_restore_$(date -u +%Y%m%d%H%M)"
psql_ -d postgres -c "ALTER DATABASE dreamer RENAME TO $aside" -c "CREATE DATABASE dreamer"
if ! docker exec "$PG" pg_restore -U "$PG_USER" -d dreamer --jobs=4 --exit-on-error /tmp/restore.dump; then
  log "restore failed - putting the previous database back"
  psql_ -d postgres -c "DROP DATABASE dreamer" -c "ALTER DATABASE $aside RENAME TO dreamer"
  exit 1
fi
log "restored: $(counts dreamer)"
log "done in $((SECONDS - started)) s; the previous database is kept as $aside - drop it once all is well"
