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
MAINTENANCE_WORKFLOWS='seed-demo reset-super-admin purge-demo-fixtures set-tenant-admin import-educakids backfill-student-links'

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

# An action named by a tag can change without a commit here, and it runs beside
# the key of the server. `uses: owner/action@<40 hex digits> # v1.2.3`.
unpinned_actions() {
  grep -rhoE 'uses: *[^ ./][^ ]*' "$REPO_ROOT/.github" | grep -vE '@[0-9a-f]{40}$'
}

# Prints each package whose tests ci.yml does not run.
untested_packages() {
  local file name
  for file in "$REPO_ROOT"/apps/*/package.json "$REPO_ROOT"/packages/*/package.json; do
    grep -qE '^ *"test": ' "$file" || continue
    name="$(sed -nE 's/^ *"name": "([^"]+)".*/\1/p' "$file" | head -n 1)"
    grep -qE -- "--filter=$name (run )?test(:cov)?( |\$)" "$WORKFLOWS_DIR/ci.yml" || echo "$name"
  done
}

# Prints each PostgreSQL version named where tests, developers and the server run.
postgres_versions() {
  grep -hoE 'postgres:[0-9][0-9a-z.-]*' "$WORKFLOWS_DIR"/*.yml "$REPO_ROOT/docker-compose.yml" "$REPO_ROOT/deploy/compose.yml" | sort -u
}

one_line() { # command...
  [[ "$("$@" | wc -l)" -eq 1 ]]
}

nothing() { # command... -> true when it prints nothing
  [[ -z "$("$@")" ]]
}

# Prints each input read through an expression that is not a choice or a switch:
# a text typed in a form must not reach the log.
typed_texts_in_expressions() {
  grep -hoE '\$\{\{[^}]*\}\}' "$WORKFLOWS_DIR"/*.yml | grep -oE 'inputs\.[a-z_]+' | sort -u \
    | grep -vxE 'inputs\.(environment|dry_run|confirm|reset|refresh|skip_tests)'
}

default_of() { # workflow input -> its default value
  awk -v name="$2" '
    $0 == "      " name ":" { inside = 1; found = 1; next }
    /^      [a-z_]+:/ { inside = 0 }
    inside && $1 == "default:" { print $2 }
    END { if (!found) print "(no such input)" }' "$WORKFLOWS_DIR/$1.yml"
}

comes_before() { # file first second -> true when both are there, in this order
  local first second
  first="$(grep -nE -- "$2" "$1" | head -n 1 | cut -d: -f1)"
  second="$(grep -nE -- "$3" "$1" | head -n 1 | cut -d: -f1)"
  [[ -n "$first" && -n "$second" && "$first" -lt "$second" ]]
}

# Prints the commands of one step.
step_script() { # workflow step-name
  awk -v step="      - name: $2" '
    $0 == step { inside = 1; next }
    inside && /^      - |^  [a-z]/ { exit }
    body { sub(/^          /, ""); print }
    inside && $0 == "        run: |" { body = 1 }' "$WORKFLOWS_DIR/$1.yml"
}

# Runs the step that publishes the images, with a registry that cuts the first
# connections, and prints the images that reached it.
publish_with_cuts() { # number
  (
    docker() {
      ((cuts-- > 0)) && return 1
      echo "$2"
    }
    sleep() { :; }
    export -f docker sleep
    cuts="$1" API_IMAGE=api TOOLS_IMAGE=tools WEB_IMAGE=web bash -e -c "$(step_script deploy-vps 'Publish images')"
  )
}

publishes_despite_cuts() { # number
  [[ "$(publish_with_cuts "$1" | xargs)" == 'api tools web' ]]
}

gives_up_publishing() {
  ! publish_with_cuts 99 > /dev/null
}

# Runs the step that loads the API image, with a stand-in that answers one code
# when it has every setting and another one when a setting is missing.
first_load() { # code-with-every-setting code-without-one
  local script
  script="$(step_script deploy-vps 'Smoke test — first load of the API')"
  [[ -n "$script" ]] || return 1
  (
    cd "$REPO_ROOT" || exit 1
    export complete="$1" incomplete="$2"
    docker() {
      # The command must be the one the server runs.
      grep -qF -- "readonly LOAD_API=\"${!#}\"" deploy/bin/deploy.sh || return 99
      [[ "$*" == *' -e RESEND_API_KEY='* ]] && return "$complete"
      return "$incomplete"
    }
    export -f docker
    API_IMAGE=api bash -e -c "$script" > /dev/null
  )
}

refuses_first_load() { # code-with-every-setting code-without-one
  [[ -n "$(step_script deploy-vps 'Smoke test — first load of the API')" ]] && ! first_load "$@"
}

check 'every action of a third party is pinned to a commit' nothing unpinned_actions
check 'the tests of every package run before a deployment' nothing untested_packages
check 'tests, developers and the server share one PostgreSQL version' one_line postgres_versions
check 'no test job holds a real e-mail key' absent 'secrets\.RESEND_API_KEY'
check 'a deployment waits for the whole test suite' file_has "$WORKFLOWS_DIR/deploy-vps.yml" 'uses: \./\.github/workflows/ci\.yml'
check 'the images are published when nothing goes wrong' publishes_despite_cuts 0
check 'an image is sent again when the registry cuts the connection' publishes_despite_cuts 2
check 'a deployment stops when the registry stays out of reach' gives_up_publishing
check 'the API is loaded as the server will do' first_load 0 1
check 'an API that the server would refuse is not published' refuses_first_load 1 1
check 'an API that misses a missing setting is not published' refuses_first_load 0 0
check 'the API is loaded before the images are published' \
  comes_before "$WORKFLOWS_DIR/deploy-vps.yml" 'name: Smoke test — first load' 'name: Publish images'
check 'the mobile web is installed after the API it calls' \
  comes_before "$WORKFLOWS_DIR/deploy-vps.yml" 'command: deploy ' 'command: mobile '
check 'an error of the site is told with the commit it runs' \
  file_has "$WORKFLOWS_DIR/deploy-vps.yml" '^ +NEXT_PUBLIC_RELEASE=\$\{\{ github\.sha \}\}$'
check 'the Caddy configuration is tested' file_has "$WORKFLOWS_DIR/ci.yml" 'deploy/tests/caddy\.sh'
check 'the journey of the platform has an account to sign in with' \
  file_has "$WORKFLOWS_DIR/ci.yml" 'SUPER_ADMIN_PASSWORD: \$\{\{ steps\.platform\.outputs\.password \}\}'
check 'no text typed in a form is read through an expression' nothing typed_texts_in_expressions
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

for name in reset-super-admin set-tenant-admin import-educakids; do
  file="$WORKFLOWS_DIR/$name.yml"
  check "$name: masks what was typed before using it" comes_before "$file" '::add-mask::' '\$RUNNER_TEMP/'
  check "$name: reads what was typed from the event payload" file_has "$file" 'GITHUB_EVENT_PATH'
done

for name in reset-super-admin set-tenant-admin; do
  check "$name: asks for 12 characters, as the script does" file_has "$WORKFLOWS_DIR/$name.yml" 'password \| length >= 12'
  check "$name: says who started it" file_has "$WORKFLOWS_DIR/$name.yml" 'OPERATOR=.*GITHUB_TRIGGERING_ACTOR'
done

# The address of a school and the login of an administrator are typed at each
# run: a value given in advance is the one used by whoever forgets to change it.
while read -r name input; do
  check "$name: $input has no default" test -z "$(default_of "$name" "$input")"
done << 'INPUTS'
import-educakids tenant_slug
import-educakids tenant_name
set-tenant-admin slug
set-tenant-admin email
reset-super-admin email
INPUTS

for name in import-educakids backfill-student-links; do
  check "$name: only simulates by default" test "$(default_of "$name" dry_run)" = 'true'
done
for input in reset refresh; do
  check "seed-demo: $input is off by default" test "$(default_of seed-demo "$input")" = 'false'
done

printf '\n%d passed, %d failed\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]]
