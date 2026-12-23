#!/usr/bin/env bash
# Starts the containers of one environment that are not running, without
# replacing those that are. Run at boot by klasso-stack@<env>.service: Docker
# may start before the data disk is mounted, PostgreSQL then refuses to start,
# and Docker does not try again.
#
#   start.sh <env>
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

# When Docker started before the disk, the API has been failing since: Compose
# gives up on a container in that state, though the API recovers by itself once
# PostgreSQL answers.
readonly ATTEMPTS=5
readonly DELAY_SECONDS="${KLASSO_START_DELAY:-20}"

env="${1:-}"
require_env "$env"
require_disk
require_installed "$env"
require_deployed "$env"
lock_environment "$env"

for ((attempt = 1; attempt <= ATTEMPTS; attempt++)); do
  if compose "$env" up -d --no-recreate; then
    log "$env is started"
    exit 0
  fi
  ((attempt == ATTEMPTS)) || sleep "$DELAY_SECONDS"
done
die 1 "$env did not start after $ATTEMPTS attempts"
