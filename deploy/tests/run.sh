#!/usr/bin/env bash
# Tests for the server-side scripts in deploy/bin.
#
# Pure Bash, no framework. `docker` and `curl` are replaced by the stubs in
# deploy/tests/stubs (first in PATH); KLASSO_ROOT points at a temp directory.
# Usage: bash deploy/tests/run.sh
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="$(cd "$TESTS_DIR/../bin" && pwd)"
SHA_A='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
SHA_B='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
IMAGE_PREFIX='ghcr.io/ultra3omda/klasso'

passed=0
failed=0
SANDBOX=''

ok() {
  passed=$((passed + 1))
  printf '  ok   %s\n' "$1"
}

ko() {
  failed=$((failed + 1))
  printf '  FAIL %s\n       %s\n' "$1" "$2"
}

assert_eq() { # name expected actual
  if [[ "$2" == "$3" ]]; then ok "$1"; else ko "$1" "expected [$2], got [$3]"; fi
}

assert_contains() { # name haystack needle
  if [[ "$2" == *"$3"* ]]; then ok "$1"; else ko "$1" "[$3] not found in [$2]"; fi
}

assert_not_contains() { # name haystack needle
  if [[ "$2" != *"$3"* ]]; then ok "$1"; else ko "$1" "[$3] unexpectedly found"; fi
}

# --- sandbox -----------------------------------------------------------------

new_sandbox() {
  SANDBOX="$(mktemp -d)"
  export KLASSO_ROOT="$SANDBOX/klasso"
  export STUB_LOG="$SANDBOX/stub.log"
  export STUB_PROBE='ok'
  export STUB_IMAGES=''
  unset STUB_FAIL_PULL STUB_FAIL_UP_COUNT
  export KLASSO_PROBE_ATTEMPTS=2
  export KLASSO_PROBE_DELAY=0
  : > "$STUB_LOG"
  mkdir -p "$KLASSO_ROOT"
}

mount_disk() { : > "$KLASSO_ROOT/.klasso-disk"; }

install_env() { # env
  local dir="$KLASSO_ROOT/$1"
  mkdir -p "$dir/backups" "$dir/mobile/releases"
  : > "$dir/compose.yml"
  printf 'KLASSO_ENV=%s\nWEB_HOST_PORT=3400\nAPI_HOST_PORT=4200\nPOSTGRES_USER=klasso\nPOSTGRES_DB=klasso\n' "$1" > "$dir/stack.env"
  : > "$dir/app.env"
}

write_images() { # env sha
  printf 'API_IMAGE=%s-api:%s\nWEB_IMAGE=%s-web:%s-%s\nTOOLS_IMAGE=%s-tools:%s\n' \
    "$IMAGE_PREFIX" "$2" "$IMAGE_PREFIX" "$1" "$2" "$IMAGE_PREFIX" "$2" > "$KLASSO_ROOT/$1/images.env"
}

cleanup_sandbox() { [[ -n "$SANDBOX" ]] && rm -rf "$SANDBOX"; }

with_stubs() { PATH="$TESTS_DIR/stubs:$PATH" "$@"; }

# A copy of deploy/bin whose three workers are replaced by recorders, so the
# dispatcher's routing can be observed without running a real deployment.
make_dispatcher_fixture() {
  local dir="$SANDBOX/bin"
  mkdir -p "$dir"
  cp "$BIN_DIR/klasso-ci" "$BIN_DIR/lib.sh" "$dir/"
  local worker
  for worker in deploy.sh mobile.sh maintenance.sh; do
    printf '#!/usr/bin/env bash\nprintf "%%s %%s\\n" "%s" "$*" >> "%s/called.log"\n' "$worker" "$SANDBOX" > "$dir/$worker"
    chmod +x "$dir/$worker"
  done
  chmod +x "$dir/klasso-ci"
  : > "$SANDBOX/called.log"
}

dispatch() { # ssh-original-command -> sets DISPATCH_CODE, DISPATCH_CALLS
  SSH_ORIGINAL_COMMAND="$1" bash "$SANDBOX/bin/klasso-ci" < /dev/null > /dev/null 2>&1
  DISPATCH_CODE=$?
  DISPATCH_CALLS="$(cat "$SANDBOX/called.log")"
  : > "$SANDBOX/called.log"
}

# --- klasso-ci ----------------------------------------------------------------

test_dispatcher() {
  echo 'klasso-ci'
  new_sandbox
  make_dispatcher_fixture

  dispatch "deploy preprod $SHA_A"
  assert_eq 'deploy preprod <sha> exits 0' 0 "$DISPATCH_CODE"
  assert_eq 'deploy preprod <sha> runs deploy.sh' "deploy.sh preprod $SHA_A" "$DISPATCH_CALLS"

  dispatch "mobile prod $SHA_A"
  assert_eq 'mobile prod <sha> runs mobile.sh' "mobile.sh prod $SHA_A" "$DISPATCH_CALLS"

  dispatch 'maintenance preprod seed-demo'
  assert_eq 'maintenance preprod seed-demo runs maintenance.sh' 'maintenance.sh preprod seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance prod seed-demo'
  assert_eq 'idempotent seed-demo is allowed on prod' 'maintenance.sh prod seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance preprod reset-and-seed-demo'
  assert_eq 'reset-and-seed-demo is allowed on preprod' 'maintenance.sh preprod reset-and-seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance prod reset-and-seed-demo'
  assert_eq 'reset-and-seed-demo on prod is forbidden (65)' 65 "$DISPATCH_CODE"
  assert_eq 'reset-and-seed-demo on prod runs nothing' '' "$DISPATCH_CALLS"

  local rejected
  for rejected in \
    "deploy staging $SHA_A" \
    'deploy preprod abc123' \
    "deploy preprod ${SHA_A}0" \
    "deploy preprod ${SHA_A^^}" \
    "deploy preprod $SHA_A; rm -rf /" \
    "deploy preprod $SHA_A extra" \
    "deploy preprod \$(id)" \
    "deploy preprod $SHA_A && id" \
    'maintenance preprod drop-everything' \
    "restart preprod $SHA_A" \
    'bash' \
    '' \
    'deploy' \
    "deploy  preprod  $SHA_A"; do
    dispatch "$rejected"
    assert_eq "rejects [$rejected] with 64" 64 "$DISPATCH_CODE"
    assert_eq "runs nothing for [$rejected]" '' "$DISPATCH_CALLS"
  done

  cleanup_sandbox
}

# --- deploy.sh ----------------------------------------------------------------

run_deploy() { # env sha -> sets DEPLOY_CODE
  with_stubs bash "$BIN_DIR/deploy.sh" "$1" "$2" > "$SANDBOX/deploy.out" 2>&1
  DEPLOY_CODE=$?
}

test_deploy() {
  echo 'deploy.sh'

  new_sandbox
  install_env preprod
  run_deploy preprod "$SHA_A"
  assert_eq 'refuses to run without the disk sentinel (70)' 70 "$DEPLOY_CODE"
  assert_eq 'does not call docker without the disk sentinel' '' "$(cat "$STUB_LOG")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  run_deploy preprod "$SHA_A"
  assert_eq 'refuses an environment that is not installed (66)' 66 "$DEPLOY_CODE"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  run_deploy preprod 'not-a-sha'
  assert_eq 'rejects a malformed sha (64)' 64 "$DEPLOY_CODE"
  run_deploy staging "$SHA_A"
  assert_eq 'rejects an unknown environment (64)' 64 "$DEPLOY_CODE"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  run_deploy preprod "$SHA_B"
  assert_eq 'healthy deploy exits 0' 0 "$DEPLOY_CODE"
  assert_contains 'images.env points at the new version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_B"
  assert_contains 'web image is tagged <env>-<sha>' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-web:preprod-$SHA_B"
  assert_contains 'images.prev.env keeps the previous version' "$(cat "$KLASSO_ROOT/preprod/images.prev.env")" "klasso-api:$SHA_A"
  assert_contains 'pulls the images' "$(cat "$STUB_LOG")" ' pull'
  assert_contains 'starts the stack' "$(cat "$STUB_LOG")" ' up -d'
  assert_contains 'uses the environment project name' "$(cat "$STUB_LOG")" '--project-name klasso-preprod'
  cleanup_sandbox

  # docker compose stats its working directory: started from a directory the
  # deploy user cannot read (an administrator's home, via sudo) it fails with
  # "permission denied". Every compose call must run from the environment's own
  # directory, wherever the script was launched from.
  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/elsewhere"
  (cd "$SANDBOX/elsewhere" && with_stubs bash "$BIN_DIR/deploy.sh" preprod "$SHA_A" > "$SANDBOX/deploy.out" 2>&1)
  local compose_calls
  compose_calls="$(awk -F '\t' '$2 == "compose" { print $1 }' "${STUB_LOG}.cwd")"
  assert_eq 'compose was called' 'yes' "$([[ -n "$compose_calls" ]] && echo yes || echo no)"
  assert_eq 'compose never runs from the caller directory' 0 "$(grep -c '/elsewhere' <<< "$compose_calls")"
  assert_eq 'every compose call runs from the environment directory' "$(wc -l <<< "$compose_calls" | tr -d ' ')" "$(grep -c '/klasso/preprod' <<< "$compose_calls")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  run_deploy preprod "$SHA_A"
  run_deploy preprod "$SHA_B"
  run_deploy preprod "$SHA_B"
  assert_contains 're-deploying the same sha keeps the real previous version' "$(cat "$KLASSO_ROOT/preprod/images.prev.env")" "klasso-api:$SHA_A"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_PROBE='fail'
  run_deploy preprod "$SHA_B"
  assert_eq 'failed probe with a previous version exits 1' 1 "$DEPLOY_CODE"
  assert_contains 'rollback restores the previous version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_not_contains 'rollback leaves no trace of the bad version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "$SHA_B"
  assert_eq 'rollback restarts the stack (two "up -d")' 2 "$(grep -c ' up -d' "$STUB_LOG")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_PROBE='fail'
  run_deploy preprod "$SHA_A"
  assert_eq 'failed probe on a first deploy exits 2' 2 "$DEPLOY_CODE"
  assert_contains 'first-deploy failure stops the stack' "$(cat "$STUB_LOG")" ' down'
  assert_eq 'first-deploy failure leaves no images.env' 'absent' "$([[ -f "$KLASSO_ROOT/preprod/images.env" ]] && echo present || echo absent)"
  cleanup_sandbox

  # A failed pull must change nothing: the running version stays described.
  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_FAIL_PULL=1
  run_deploy preprod "$SHA_B"
  assert_eq 'a failed pull exits 3' 3 "$DEPLOY_CODE"
  assert_contains 'a failed pull leaves images.env on the running version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_not_contains 'a failed pull never records the version it could not fetch' "$(cat "$KLASSO_ROOT/preprod/images.env")" "$SHA_B"
  assert_not_contains 'a failed pull does not restart anything' "$(cat "$STUB_LOG")" ' up -d'
  assert_eq 'a failed pull leaves no temporary file' 0 "$(find "$KLASSO_ROOT/preprod" -name 'images.next.env' | wc -l | tr -d ' ')"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_FAIL_PULL=1
  run_deploy preprod "$SHA_A"
  assert_eq 'a failed pull on a first deploy exits 3' 3 "$DEPLOY_CODE"
  assert_eq 'a failed pull on a first deploy records nothing' 'absent' "$([[ -f "$KLASSO_ROOT/preprod/images.env" ]] && echo present || echo absent)"
  cleanup_sandbox

  # A healthy -> B cannot be pulled -> C fails its probes: rollback must land
  # on A, the last version that actually ran, never on B.
  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  local sha_c='cccccccccccccccccccccccccccccccccccccccc'
  export STUB_FAIL_PULL=1
  run_deploy preprod "$SHA_B"
  unset STUB_FAIL_PULL
  export STUB_PROBE='fail'
  run_deploy preprod "$sha_c"
  assert_eq 'the later failing deploy exits 1' 1 "$DEPLOY_CODE"
  assert_contains 'rollback lands on the last version that ran' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_not_contains 'rollback never starts the version that was never pulled' "$(cat "$KLASSO_ROOT/preprod/images.env")" "$SHA_B"
  cleanup_sandbox

  # `up` itself failing (a container cannot start) is a failed deployment too.
  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_FAIL_UP_COUNT=1
  run_deploy preprod "$SHA_B"
  assert_eq 'a failing "up" with a previous version exits 1' 1 "$DEPLOY_CODE"
  assert_contains 'a failing "up" restores the previous version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_eq 'a failing "up" is followed by a restoring "up"' 2 "$(grep -c ' up -d' "$STUB_LOG")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_FAIL_UP_COUNT=1
  run_deploy preprod "$SHA_A"
  assert_eq 'a failing "up" on a first deploy exits 2' 2 "$DEPLOY_CODE"
  assert_contains 'a failing "up" on a first deploy stops the stack' "$(cat "$STUB_LOG")" ' down'
  assert_eq 'a failing "up" on a first deploy leaves no images.env' 'absent' "$([[ -f "$KLASSO_ROOT/preprod/images.env" ]] && echo present || echo absent)"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  install_env prod
  write_images preprod "$SHA_A"
  write_images prod "$SHA_A"
  local stale='cccccccccccccccccccccccccccccccccccccccc'
  export STUB_IMAGES="$IMAGE_PREFIX-api:$SHA_A
$IMAGE_PREFIX-api:$SHA_B
$IMAGE_PREFIX-api:$stale
$IMAGE_PREFIX-web:preprod-$stale
postgres:17-alpine
some-other-project:latest"
  run_deploy preprod "$SHA_B"
  assert_contains 'prunes Klasso images no environment references' "$(cat "$STUB_LOG")" "image rm $IMAGE_PREFIX-api:$stale"
  assert_contains 'prunes stale web images too' "$(cat "$STUB_LOG")" "image rm $IMAGE_PREFIX-web:preprod-$stale"
  assert_not_contains 'keeps the image prod still runs' "$(cat "$STUB_LOG")" "image rm $IMAGE_PREFIX-api:$SHA_A"
  assert_not_contains 'never touches images of other projects' "$(cat "$STUB_LOG")" 'image rm some-other-project'
  assert_not_contains 'never removes the database image' "$(cat "$STUB_LOG")" 'image rm postgres'
  cleanup_sandbox
}

# --- mobile.sh ----------------------------------------------------------------

make_bundle() { # dest.tgz  (valid bundle)
  local src="$SANDBOX/bundle-src"
  mkdir -p "$src/_expo/static"
  echo '<html>app</html>' > "$src/index.html"
  echo 'js' > "$src/_expo/static/app.js"
  tar -czf "$1" -C "$src" .
}

run_mobile() { # env sha archive -> sets MOBILE_CODE
  with_stubs bash "$BIN_DIR/mobile.sh" "$1" "$2" < "$3" > "$SANDBOX/mobile.out" 2>&1
  MOBILE_CODE=$?
}

test_mobile() {
  echo 'mobile.sh'

  new_sandbox
  mount_disk
  install_env preprod
  make_bundle "$SANDBOX/ok.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/ok.tgz"
  local mobile="$KLASSO_ROOT/preprod/mobile"
  assert_eq 'valid bundle exits 0' 0 "$MOBILE_CODE"
  assert_eq 'release is installed' 'yes' "$([[ -f "$mobile/releases/$SHA_A/index.html" ]] && echo yes || echo no)"
  assert_eq 'nested assets are installed' 'yes' "$([[ -f "$mobile/releases/$SHA_A/_expo/static/app.js" ]] && echo yes || echo no)"
  assert_eq '"courant" serves the new release' '<html>app</html>' "$(cat "$mobile/courant/index.html" 2> /dev/null)"
  if [[ -L "$mobile/courant" ]]; then
    assert_eq '"courant" is a relative link to the release' "releases/$SHA_A" "$(readlink "$mobile/courant")"
  fi
  assert_eq 'no temporary directory is left behind' 0 "$(find "$mobile" -maxdepth 1 -name '.incoming.*' | wc -l | tr -d ' ')"

  # The switch and the pruning rely on real symlinks (absent from Git Bash on
  # Windows, where `ln -s` copies): these cases run on Linux only.
  if [[ -L "$mobile/courant" ]]; then
    local index sha
    for index in 2 3 4 5; do
      sha="$(printf '%040d' "$index")"
      echo "<html>release $index</html>" > "$SANDBOX/bundle-src/index.html"
      tar -czf "$SANDBOX/next.tgz" -C "$SANDBOX/bundle-src" .
      run_mobile preprod "$sha" "$SANDBOX/next.tgz"
      touch -d "2026-01-0$index 00:00:00" "$mobile/releases/$sha"
    done
    assert_eq 'a later bundle replaces the live one' '<html>release 5</html>' "$(cat "$mobile/courant/index.html")"
    assert_eq '"courant" points at the latest release' "releases/$(printf '%040d' 5)" "$(readlink "$mobile/courant")"
    # An archive whose files carry an old date (tar restores mtimes) must still
    # count as the newest release once installed.
    touch -d '2020-01-01 00:00:00' "$SANDBOX/bundle-src" "$SANDBOX/bundle-src/index.html"
    tar -czf "$SANDBOX/next.tgz" -C "$SANDBOX/bundle-src" .
    run_mobile preprod "$(printf '%040d' 6)" "$SANDBOX/next.tgz"
    assert_eq 'a release built from old files is still the live one' "releases/$(printf '%040d' 6)" "$(readlink "$mobile/courant")"
    assert_eq 'the release just installed survives pruning' 'yes' "$([[ -d "$mobile/releases/$(printf '%040d' 6)" ]] && echo yes || echo no)"
    assert_eq 'only the 3 newest releases are kept' 3 "$(find "$mobile/releases" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')"
    assert_eq 'the live release survives pruning' 'yes' "$([[ -f "$mobile/courant/index.html" ]] && echo yes || echo no)"
  fi
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/evil-src"
  echo 'pwned' > "$SANDBOX/evil-src/payload"
  echo '<html>app</html>' > "$SANDBOX/evil-src/index.html"
  tar -czPf "$SANDBOX/evil.tgz" -C "$SANDBOX/evil-src" --transform 's,^payload$,../evil,' payload index.html
  run_mobile preprod "$SHA_A" "$SANDBOX/evil.tgz"
  assert_eq 'archive with a ../ member is refused' 65 "$MOBILE_CODE"
  assert_eq 'nothing is written outside the release' 0 "$(find "$KLASSO_ROOT" -name evil | wc -l | tr -d ' ')"
  assert_eq 'refused archive installs no release' 'no' "$([[ -e "$KLASSO_ROOT/preprod/mobile/releases/$SHA_A" ]] && echo yes || echo no)"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/link-src"
  echo '<html>app</html>' > "$SANDBOX/link-src/index.html"
  if ln -s /etc/passwd "$SANDBOX/link-src/leak" 2> /dev/null && [[ -L "$SANDBOX/link-src/leak" ]]; then
    tar -czf "$SANDBOX/link.tgz" -C "$SANDBOX/link-src" .
    run_mobile preprod "$SHA_A" "$SANDBOX/link.tgz"
    assert_eq 'archive containing a symlink is refused' 65 "$MOBILE_CODE"
  fi
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/empty-src"
  echo 'not an app' > "$SANDBOX/empty-src/readme.txt"
  tar -czf "$SANDBOX/noindex.tgz" -C "$SANDBOX/empty-src" .
  run_mobile preprod "$SHA_A" "$SANDBOX/noindex.tgz"
  assert_eq 'bundle without index.html is refused' 65 "$MOBILE_CODE"
  echo 'this is not a tarball' > "$SANDBOX/garbage.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/garbage.tgz"
  assert_eq 'garbage input is refused' 65 "$MOBILE_CODE"
  cleanup_sandbox

  new_sandbox
  install_env preprod
  make_bundle "$SANDBOX/ok.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/ok.tgz"
  assert_eq 'refuses to run without the disk sentinel (70)' 70 "$MOBILE_CODE"
  cleanup_sandbox
}

# --- maintenance.sh -----------------------------------------------------------

run_maintenance() { # env task stdin-text -> sets MAINT_CODE
  printf '%s' "$3" | with_stubs bash "$BIN_DIR/maintenance.sh" "$1" "$2" > "$SANDBOX/maint.out" 2>&1
  MAINT_CODE=$?
}

test_maintenance() {
  echo 'maintenance.sh'

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  run_maintenance preprod purge-demo-fixtures ''
  assert_eq 'runs a task without parameters' 0 "$MAINT_CODE"
  assert_contains 'runs it in the tools service' "$(cat "$STUB_LOG")" '--profile tools run --rm'
  assert_contains 'runs the purge script' "$(cat "$STUB_LOG")" 'scripts/purge-demo-fixtures.ts'

  : > "$STUB_LOG"
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=smiley\nADMIN_EMAIL=admin@example.test\nADMIN_PASSWORD=s3cret-Value!\n'
  assert_eq 'accepts the parameters of set-tenant-admin' 0 "$MAINT_CODE"
  assert_contains 'forwards parameters by name only' "$(cat "$STUB_LOG")" '-e ADMIN_PASSWORD'
  assert_not_contains 'never puts a parameter value on the command line' "$(cat "$STUB_LOG")" 's3cret-Value!'

  : > "$STUB_LOG"
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=smiley\nDATABASE_URL=postgres://elsewhere\n'
  assert_eq 'rejects a parameter that is not allowed for the task (64)' 64 "$MAINT_CODE"
  assert_eq 'runs nothing when a parameter is rejected' '' "$(cat "$STUB_LOG")"

  run_maintenance preprod purge-demo-fixtures $'not a key value line\n'
  assert_eq 'rejects a malformed parameter line (64)' 64 "$MAINT_CODE"

  run_maintenance preprod drop-everything ''
  assert_eq 'rejects an unknown task (64)' 64 "$MAINT_CODE"

  # A missing password would make the script generate one and print it: the
  # output of these tasks ends up in a public CI log.
  : > "$STUB_LOG"
  run_maintenance preprod reset-super-admin $'SUPER_ADMIN_EMAIL=support@example.test\n'
  assert_eq 'reset-super-admin without a password is refused (64)' 64 "$MAINT_CODE"
  run_maintenance preprod reset-super-admin $'SUPER_ADMIN_EMAIL=support@example.test\nSUPER_ADMIN_NEW_PASSWORD=\n'
  assert_eq 'reset-super-admin with an empty password is refused (64)' 64 "$MAINT_CODE"
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=smiley\nADMIN_EMAIL=admin@example.test\n'
  assert_eq 'set-tenant-admin without a password is refused (64)' 64 "$MAINT_CODE"
  assert_eq 'runs nothing when a required parameter is missing' '' "$(cat "$STUB_LOG")"
  run_maintenance preprod reset-super-admin $'SUPER_ADMIN_EMAIL=support@example.test\nSUPER_ADMIN_NEW_PASSWORD=A-long-enough-passw0rd\n'
  assert_eq 'reset-super-admin with its parameters runs' 0 "$MAINT_CODE"

  : > "$STUB_LOG"
  run_maintenance prod reset-and-seed-demo ''
  assert_eq 'refuses reset-and-seed-demo on prod even when called directly (65)' 65 "$MAINT_CODE"
  assert_eq 'runs nothing for the refused reset' '' "$(cat "$STUB_LOG")"

  : > "$STUB_LOG"
  run_maintenance preprod reset-and-seed-demo ''
  assert_contains 'reset-and-seed-demo resets the preprod database' "$(cat "$STUB_LOG")" 'prisma migrate reset --force'

  : > "$STUB_LOG"
  run_maintenance preprod seed-demo ''
  assert_not_contains 'seed-demo never resets' "$(cat "$STUB_LOG")" 'migrate reset'
  assert_contains 'seed-demo seeds' "$(cat "$STUB_LOG")" 'prisma db seed'
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  run_maintenance preprod purge-demo-fixtures ''
  assert_eq 'refuses to run before anything is deployed (66)' 66 "$MAINT_CODE"
  cleanup_sandbox

  # import-educakids: parameters, one empty line, then the export as a tarball.
  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  mkdir -p "$SANDBOX/export/data"
  echo '[]' > "$SANDBOX/export/data/students.json"
  {
    printf 'TENANT_NAME=Smiley\nDRY_RUN=true\n\n'
    tar -czf - -C "$SANDBOX/export" .
  } > "$SANDBOX/import-input"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/import-input" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'import-educakids accepts parameters followed by a payload' 0 "$?"
  assert_contains 'mounts the export read-only where the script reads it' "$(cat "$STUB_LOG")" ':/repo/tools/educakids-export/output:ro'
  assert_contains 'forwards the tenant name by name only' "$(cat "$STUB_LOG")" '-e TENANT_NAME'
  assert_not_contains 'keeps the tenant name off the command line' "$(cat "$STUB_LOG")" 'Smiley'
  assert_eq 'the export does not outlive the task' 0 "$(find "$KLASSO_ROOT/preprod" -maxdepth 1 -name '.import.*' | wc -l | tr -d ' ')"

  # The payload is untrusted too: same rules as a mobile bundle.
  : > "$STUB_LOG"
  mkdir -p "$SANDBOX/evil-export"
  echo 'pwned' > "$SANDBOX/evil-export/payload"
  {
    printf 'TENANT_NAME=Smiley\n\n'
    tar -czPf - -C "$SANDBOX/evil-export" --transform 's,^payload$,../evil,' payload
  } > "$SANDBOX/evil-input"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/evil-input" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'an import payload with a ../ member is refused (65)' 65 "$?"
  assert_eq 'nothing is written outside the import directory' 0 "$(find "$KLASSO_ROOT" -name evil | wc -l | tr -d ' ')"
  assert_eq 'runs nothing for the refused payload' '' "$(cat "$STUB_LOG")"

  : > "$STUB_LOG"
  printf 'DRY_RUN=true\n\n' > "$SANDBOX/no-tenant"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/no-tenant" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'import-educakids without a tenant name is refused (64)' 64 "$?"

  : > "$STUB_LOG"
  printf 'TENANT_NAME=Smiley\n\nthis is not a tarball' > "$SANDBOX/bad-input"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/bad-input" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'a payload that is not a tarball is refused (65)' 65 "$?"
  assert_eq 'runs nothing when the payload is refused' '' "$(cat "$STUB_LOG")"
  assert_eq 'a refused payload is cleaned up too' 0 "$(find "$KLASSO_ROOT/preprod" -maxdepth 1 -name '.import.*' | wc -l | tr -d ' ')"
  cleanup_sandbox
}

# --- backup.sh ----------------------------------------------------------------

test_backup() {
  echo 'backup.sh'

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  local daily="$KLASSO_ROOT/prod/backups/daily"
  mkdir -p "$daily"
  local day
  for day in 01 02 03 04 05 06 07 08 09; do
    echo old > "$daily/klasso-prod-202601${day}T020000Z.dump"
  done
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'backup exits 0' 0 "$?"
  assert_eq 'keeps the 7 most recent daily dumps' 7 "$(find "$daily" -name '*.dump' | wc -l | tr -d ' ')"
  assert_eq 'the oldest dump is rotated out' 'no' "$([[ -e "$daily/klasso-prod-20260101T020000Z.dump" ]] && echo yes || echo no)"
  assert_eq 'the new dump is not empty' 'yes' "$([[ -n "$(find "$daily" -name '*.dump' -newer "$KLASSO_ROOT/.klasso-disk" -size +0)" ]] && echo yes || echo no)"
  assert_contains 'dumps through the postgres service' "$(cat "$STUB_LOG")" 'exec -T postgres'
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  export STUB_DUMP='empty'
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  local code=$?
  unset STUB_DUMP
  assert_eq 'an empty dump is an error' 1 "$code"
  assert_eq 'an empty dump is not kept' 0 "$(find "$KLASSO_ROOT/prod/backups" -name '*.dump' | wc -l | tr -d ' ')"
  cleanup_sandbox
}

# --- systemd units -------------------------------------------------------------

unit_value() { # file key -> the value of the last `key=` line
  sed -n "s/^$2=//p" "$1" 2>/dev/null | tail -n 1
}

test_systemd() {
  printf '\nsystemd units\n'
  local unit_dir service timer
  unit_dir="$(cd "$TESTS_DIR/.." && pwd)/systemd"
  service="$unit_dir/klasso-backup@.service"
  timer="$unit_dir/klasso-backup@.timer"

  assert_eq 'the backup service runs backup.sh for its instance' \
    '/mnt/klasso/bin/backup.sh %i' "$(unit_value "$service" ExecStart)"
  assert_eq 'the backup service runs once per activation' 'oneshot' "$(unit_value "$service" Type)"
  assert_eq 'the backup service runs as the deployment user' 'klasso-deploy' "$(unit_value "$service" User)"
  assert_eq 'the backup service is skipped when the data disk is not mounted' \
    '/mnt/klasso/.klasso-disk' "$(unit_value "$service" ConditionPathExists)"
  assert_eq 'the backup service never runs as a root-capable unit' \
    'true' "$(unit_value "$service" NoNewPrivileges)"

  assert_eq 'a hung backup is stopped instead of blocking every later run' \
    'yes' "$([[ -n "$(unit_value "$service" TimeoutStartSec)" ]] && echo yes || echo no)"
  assert_eq 'the timer can be enabled: it has an [Install] section' \
    '1' "$(grep -c '^\[Install\]$' "$timer" 2>/dev/null)"

  assert_eq 'the timer fires daily' 'daily' "$(unit_value "$timer" OnCalendar | cut -d' ' -f1)"
  assert_eq 'a run missed while the server was down is caught up' 'true' "$(unit_value "$timer" Persistent)"
  assert_eq 'runs are spread to avoid a fixed-minute spike' \
    'yes' "$([[ -n "$(unit_value "$timer" RandomizedDelaySec)" ]] && echo yes || echo no)"
  assert_eq 'the timer is enabled through timers.target' 'timers.target' "$(unit_value "$timer" WantedBy)"
  assert_eq 'the timer starts the service of the same instance' \
    'klasso-backup@%i.service' "$(unit_value "$timer" Unit)"
}

test_dispatcher
test_deploy
test_mobile
test_maintenance
test_backup
test_systemd

printf '\n%d passed, %d failed\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]]
