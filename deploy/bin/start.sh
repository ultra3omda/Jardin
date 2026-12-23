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

env="${1:-}"
require_env "$env"
require_disk
require_installed "$env"
require_deployed "$env"
lock_environment "$env"

compose "$env" up -d --no-recreate
log "$env is started"
