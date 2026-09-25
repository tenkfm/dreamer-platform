#!/usr/bin/env bash
# One-time server setup for Dreamer (BE-12.3), run as root by Tony - never by CI:
#   sudo deploy/setup-server.sh /path/to/deploy_key.pub
#
# Creates the unprivileged dreamer-deploy user (no password, no sudo, SSH key
# only), /srv/dreamer/<stage>, and its crontab (deploy/crontab: backups). The user is in the docker group to run the
# stacks - which on this host is as good as root, the same trade Creogen's
# deploy user makes; keep its key in GitHub's environment secrets only.
set -euo pipefail
KEY="${1:?public key file of the deploy key}"
USER_=dreamer-deploy
ROOT=/srv/dreamer

id "$USER_" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$USER_"
passwd -l "$USER_" >/dev/null
usermod -aG docker "$USER_"

install -d -m 700 -o "$USER_" -g "$USER_" "/home/$USER_/.ssh"
install -m 600 -o "$USER_" -g "$USER_" "$KEY" "/home/$USER_/.ssh/authorized_keys"

for stage in staging prod; do
  install -d -m 750 -o "$USER_" -g "$USER_" "$ROOT/$stage" "$ROOT/$stage/src" "$ROOT/$stage/backups"
  # The env file is written by hand from deploy/env.example; the deploy only reads it.
  [ -f "$ROOT/$stage/.env" ] || install -m 600 -o "$USER_" -g "$USER_" /dev/null "$ROOT/$stage/.env"
done
crontab -u "$USER_" "$(dirname "$0")/crontab"
echo "Ready: $USER_, $ROOT/{staging,prod}. Fill $ROOT/<stage>/.env, then deploy/check-env.sh it."
