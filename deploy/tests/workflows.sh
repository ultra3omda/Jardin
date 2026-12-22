#!/usr/bin/env bash
# Hygiene checks on the GitHub workflows that reach the server.
#
# The repository is public, so its Actions logs are too. A step's `env:` block
# is printed in the log, and workflow inputs are not masked: a password must
# never be read through `${{ inputs.* }}`.
# Usage: bash deploy/tests/workflows.sh
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
WORKFLOWS_DIR="$REPO_ROOT/.github/workflows"
MAINTENANCE_WORKFLOWS='seed-demo reset-super-admin purge-demo-fixtures set-tenant-admin import-educakids'

passed=0
failed=0

check() { # description command...
  local description="$1"
  shift
  if "$@"; then
    passed=$((passed + 1))
    printf '  ok   %s\n' "$description"
  else
    failed=$((failed + 1))
    printf '  FAIL %s\n' "$description"
  fi
}

absent() { # pattern -> true when no workflow or action contains it
  ! grep -rqE -- "$1" "$REPO_ROOT/.github"
}

file_has() { # file pattern
  grep -qE -- "$2" "$1"
}

check 'no password is read through a ${{ inputs.* }} expression' absent '\$\{\{ *inputs\.(password|[a-z_]*password[a-z_]*) *\}\}'
check 'no workflow reads a database connection secret' absent 'secrets\.(DATABASE_URL|IMPORT_DATABASE_URL)'
check 'no workflow reads a Vercel or Railway token' absent 'secrets\.(VERCEL_TOKEN|RAILWAY_TOKEN[A-Z_]*)'
check 'no workflow prints commands as they run (set -x)' absent '^\s*set -[a-z]*x'

for name in $MAINTENANCE_WORKFLOWS; do
  file="$WORKFLOWS_DIR/$name.yml"
  check "$name: exists" test -f "$file"
  check "$name: declares minimal permissions" file_has "$file" '^permissions:'
  check "$name: goes through the restricted remote action" file_has "$file" 'uses: \./\.github/actions/klasso-remote'
  check "$name: never interrupts a running task" file_has "$file" 'cancel-in-progress: false'
done

for name in reset-super-admin set-tenant-admin; do
  file="$WORKFLOWS_DIR/$name.yml"
  check "$name: masks the password before using it" file_has "$file" '::add-mask::'
  check "$name: reads the password from the event payload" file_has "$file" 'GITHUB_EVENT_PATH'
done

printf '\n%d passed, %d failed\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]]
