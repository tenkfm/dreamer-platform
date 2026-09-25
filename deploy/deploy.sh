#!/usr/bin/env bash
# Deploys the current commit to a stage (BE-12.3), Creogen's way: the tree is
# synced to the server, the image is built there, migrations run through the
# one-shot service, /health decides, and a failure brings the previous image back.
#
#   deploy/deploy.sh staging                 # api and worker
#   deploy/deploy.sh staging --api           # only the API
#   deploy/deploy.sh prod --worker --confirm-prod
#
#   DEPLOY_HOST   the server (an ssh host or alias); required
#   DEPLOY_USER   default dreamer-deploy - never root
#   DEPLOY_ROOT   default /srv/dreamer
#
# Production needs --confirm-prod: a deploy to prod happens only after Tony's
# explicit yes, and the flag is where that yes is written down.
set -euo pipefail

usage() { sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

STAGE="${1:-}"
[ -n "$STAGE" ] || usage
shift
SERVICES=()
CONFIRM_PROD=false
for arg in "$@"; do
  case "$arg" in
    --api) SERVICES+=(dreamer-api) ;;
    --worker) SERVICES+=(dreamer-worker) ;;
    --all) ;;
    --confirm-prod) CONFIRM_PROD=true ;;
    *) usage ;;
  esac
done
[ ${#SERVICES[@]} -gt 0 ] || SERVICES=(dreamer-api dreamer-worker)

case "$STAGE" in
  staging) ;;
  prod) [ "$CONFIRM_PROD" = true ] || { echo "A deploy to prod needs --confirm-prod (and Tony's yes)."; exit 1; } ;;
  *) echo "Unknown stage: $STAGE (staging or prod)"; exit 1 ;;
esac

HOST="${DEPLOY_HOST:?DEPLOY_HOST is not set}"
USER_="${DEPLOY_USER:-dreamer-deploy}"
ROOT="${DEPLOY_ROOT:-/srv/dreamer}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO"

# The image is tagged with the commit, so the tree must be exactly that commit.
if [ -n "$(git status --porcelain)" ]; then
  echo "The working tree has uncommitted changes; commit or stash them first."
  exit 1
fi
TAG="$(git rev-parse --short=12 HEAD)"

echo "Deploying $TAG to $STAGE ($HOST) - ${SERVICES[*]}"
started=$SECONDS

# The tree is clean (untracked files included), so with .gitignore as the filter
# the commit travels - no .env, node_modules or build output - and whatever left
# the repo leaves the server too. rsync reads `!pattern` lines as plain
# patterns, so the one negated file that matters is included by hand.
rsync -az --delete --delete-excluded --include=/.env.example --filter=':- .gitignore' --exclude=.git \
  -e "ssh -o BatchMode=yes" ./ "$USER_@$HOST:$ROOT/$STAGE/src/"

ssh -o BatchMode=yes "$USER_@$HOST" \
  "DEPLOY_ROOT='$ROOT' bash '$ROOT/$STAGE/src/deploy/remote-deploy.sh' '$STAGE' '$TAG' ${SERVICES[*]}"

echo "Deployed $TAG to $STAGE in $((SECONDS - started)) s"
