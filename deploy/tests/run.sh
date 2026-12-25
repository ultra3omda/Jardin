#!/usr/bin/env bash
# Tests for the server-side scripts in deploy/bin.
#
# Pure Bash, no framework. `docker`, `curl`, `df` and `openssl` are replaced by
# the stubs in deploy/tests/stubs (first in PATH); KLASSO_ROOT points at a temp directory.
# Usage: bash deploy/tests/run.sh
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="$(cd "$TESTS_DIR/../bin" && pwd)"

# shellcheck source=deploy/tests/helpers.sh
. "$TESTS_DIR/helpers.sh"
for file in "$TESTS_DIR"/test-*.sh; do
  # shellcheck source=/dev/null
  . "$file"
done

test_dispatcher
test_deploy
test_deploy_first_load
test_deploy_migrations
test_deploy_disk_space
test_deploy_outdated_files
test_deploy_survives_the_connection
test_mobile
test_maintenance
test_import
test_backup
test_backup_offsite
test_restore
test_start
test_notify
test_watch
test_systemd
test_docs

printf '\n%d passed, %d failed\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]]
