#!/usr/bin/env bash
# The server half of a deploy (BE-12.3), run by deploy/deploy.sh over SSH as
# dreamer-deploy, from the tree it has just synced:
#
#   remote-deploy.sh <stage> <image tag> <services...>     services: dreamer-api dreamer-worker
#
# Order, and why:
#   1. the env file is checked      - a missing secret fails here, not at 3 a.m.
#   2. the image is built           - the running containers are untouched while it builds
#   3. migrations run (one-shot)    - a failed migration stops the deploy; old containers keep serving
#   4. the services are replaced    - only the ones asked for
#   5. /health is polled            - the API answering with its database and Redis
#   6. on failure, the previous image comes back
#
# Migrations are not rolled back: they must stay compatible with the previous
# release (add first, drop a release later - docs/deployment.md).
set -euo pipefail

STAGE="${1:?stage}"
TAG="${2:?image tag}"
shift 2
SERVICES=("$@")
[ ${#SERVICES[@]} -gt 0 ] || SERVICES=(dreamer-api dreamer-worker)

ROOT="${DEPLOY_ROOT:-/srv/dreamer}"
DIR="$ROOT/$STAGE"
SRC="$DIR/src"
ENV_FILE="$DIR/.env"
case "$STAGE" in
  prod) DEFAULT_PORT=3100 ;;
  staging) DEFAULT_PORT=3110 ;;
  *) DEFAULT_PORT="" ;;
esac
API_PORT="${API_PORT:-$DEFAULT_PORT}"
[ -n "$API_PORT" ] || { echo "API_PORT is needed for stage $STAGE"; exit 1; }
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-90}"
KEEP_IMAGES="${KEEP_IMAGES:-3}"

log() { echo "[deploy $STAGE $(date -u +%H:%M:%S)] $*"; }

# What docker-compose.prod.yml reads; only the image tag differs between calls.
export STAGE API_PORT DREAMER_ENV_FILE="$ENV_FILE"
compose() {
  IMAGE_TAG="$1" docker compose -p "dreamer-$STAGE" -f "$SRC/docker-compose.prod.yml" "${@:2}"
}

api_healthy() {
  local deadline=$((SECONDS + HEALTH_TIMEOUT))
  while [ $SECONDS -lt $deadline ]; do
    if curl -fsS --max-time 5 "http://127.0.0.1:$API_PORT/health" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  return 1
}

# The worker has no HTTP: healthy = still running, not restarting, 20 s after the start.
worker_healthy() {
  sleep 20
  local state
  state=$(docker inspect -f '{{.State.Running}} {{.RestartCount}}' "dreamer-$STAGE-worker" 2>/dev/null || echo "false 0")
  [ "$state" = "true 0" ]
}

healthy() {
  local s
  for s in "${SERVICES[@]}"; do
    case "$s" in
      dreamer-api) api_healthy || { log "the API did not answer /health in ${HEALTH_TIMEOUT} s"; return 1; } ;;
      dreamer-worker) worker_healthy || { log "the worker is not running steadily"; return 1; } ;;
    esac
  done
}

started=$SECONDS
# A push and a manual run may reach the same stage at once; the second waits its turn out.
if command -v flock >/dev/null; then
  exec 9>"$DIR/.deploy.lock"
  flock -n 9 || { log "another deploy to $STAGE is running"; exit 1; }
fi
"$SRC/deploy/check-env.sh" "$ENV_FILE"

PREVIOUS=""
[ -f "$DIR/current-tag" ] && PREVIOUS=$(cat "$DIR/current-tag")
log "deploying $TAG (${SERVICES[*]}); running now: ${PREVIOUS:-nothing}"

log "building the image"
docker build -q -t "dreamer-api:$TAG" "$SRC" >/dev/null

log "starting Postgres, PgBouncer, Redis"
compose "$TAG" up -d --wait dreamer-postgres dreamer-redis
compose "$TAG" up -d dreamer-pgbouncer

log "applying migrations"
if ! compose "$TAG" run --rm --no-deps dreamer-migrate; then
  log "migration failed - nothing restarted, ${PREVIOUS:-nothing} keeps running"
  exit 1
fi

log "replacing ${SERVICES[*]}"
compose "$TAG" up -d --no-deps "${SERVICES[@]}"

if ! healthy; then
  if [ -n "$PREVIOUS" ]; then
    log "rolling back to $PREVIOUS"
    compose "$PREVIOUS" up -d --no-deps "${SERVICES[@]}"
    healthy && log "rolled back; $PREVIOUS is serving" || log "the rollback is not healthy either - look now"
  else
    log "first deploy, nothing to roll back to"
  fi
  exit 1
fi

echo "$TAG" >"$DIR/current-tag"
echo "$(date -u +%FT%TZ) $TAG ${SERVICES[*]}" >>"$DIR/deploys.log"

# Our images only, newest first; the running one and the last few stay for rollbacks.
docker images dreamer-api --format '{{.Tag}}' |
  grep -vx "$TAG" | grep -vx "${PREVIOUS:-}" | tail -n +"$KEEP_IMAGES" |
  while read -r old; do docker rmi "dreamer-api:$old" >/dev/null 2>&1 || true; done

log "done in $((SECONDS - started)) s"
