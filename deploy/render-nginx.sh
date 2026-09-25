#!/usr/bin/env bash
# Renders the edge nginx site of one stage (BE-12.2).
#   deploy/render-nginx.sh staging staging-api.example.com 3110 > /etc/nginx/sites-available/dreamer-staging.conf
set -euo pipefail
STAGE="$1" API_HOST="$2" API_PORT="$3"
export STAGE API_HOST API_PORT
# Only our variables: nginx's own $host, $scheme, ... stay as they are.
envsubst '${STAGE} ${API_HOST} ${API_PORT}' < "$(dirname "$0")/nginx/dreamer-api.conf.template"
