# shellcheck shell=bash
# Tests of what deploy.sh does before it replaces anything: disk space, first
# load of the new API, database migrations, files the release expects on the
# server. Sourced by run.sh, after test-deploy.sh (run_deploy).

# Exit code of the command that loads the API, run for real by Node on a stand-in
# of the built API: a dist/app.module.js with this content, or none at all.
load_exit_code() { # command [content]
  local dir="$SANDBOX/api" code=0
  rm -rf "$dir"
  mkdir -p "$dir/dist"
  [[ $# -lt 2 ]] || printf '%s\n' "$2" > "$dir/dist/app.module.js"
  (cd "$dir" && timeout 30 node -e "$1" > /dev/null 2>&1) || code=$?
  echo "$code"
}

test_deploy_first_load() {
  echo 'deploy.sh: first load of the new API'

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  run_deploy preprod "$SHA_B"
  local pull load migrate call
  pull="$(call_position ' pull')"
  load="$(call_position 'dist/app.module')"
  migrate="$(call_position 'prisma migrate deploy')"
  call="$(grep 'dist/app.module' "$STUB_LOG")"
  assert_eq 'loads the new API after the pull and before anything changes' 'yes' \
    "$([[ "$pull" -gt 0 && "$load" -gt "$pull" && "$migrate" -gt "$load" ]] && echo yes || echo "pull=$pull load=$load migrate=$migrate")"
  assert_contains 'loads it in a throwaway container' "$call" ' run --rm '
  assert_contains 'starts nothing else for that' "$call" ' --no-deps '
  assert_contains 'loads the new version, not the running one' "$call" 'images.next.env'
  assert_contains 'loads the API, with its settings' "$call" ' --no-deps api node -e '

  local command="${call#* node -e }" module
  assert_eq 'accepts an API that loads' 0 "$(load_exit_code "$command" 'module.exports = {};')"
  assert_eq 'does not wait for what an API leaves open' 0 \
    "$(load_exit_code "$command" 'setInterval(() => {}, 1000); module.exports = {};')"
  # How Nest reports a refused setting: a promise that has already failed when
  # `require` returns.
  assert_eq 'refuses an API that refuses its settings' 1 \
    "$(load_exit_code "$command" 'module.exports = { imports: [Promise.reject(new Error("refused"))] };')"
  assert_eq 'refuses an API that is not there' 1 "$(load_exit_code "$command")"
  # Renamed in the API and not here, it would stop every deployment.
  module="${command#*dist/}"
  assert_contains 'loads the module the API starts from' \
    "$(cat "$TESTS_DIR/../../apps/api/src/main.ts")" "from './${module%%\'*}'"
  assert_eq 'an API that loads leaves no details' 0 "$(find "$KLASSO_ROOT/preprod/logs" -name 'load-*.log' | wc -l | tr -d ' ')"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_FAIL_LOAD=1
  run_deploy preprod "$SHA_B"
  assert_eq 'an API that does not load exits 6' 6 "$DEPLOY_CODE"
  assert_not_contains 'an API that does not load leaves the database alone' "$(cat "$STUB_LOG")" 'prisma migrate deploy'
  assert_not_contains 'an API that does not load replaces no container' "$(cat "$STUB_LOG")" ' up -d'
  assert_contains 'an API that does not load leaves the running version described' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_eq 'an API that does not load leaves no temporary file' 0 "$(find "$KLASSO_ROOT/preprod" -name 'images.next.env' | wc -l | tr -d ' ')"
  assert_contains 'an API that does not load says that nothing changed' "$(cat "$SANDBOX/deploy.out")" 'nothing was changed'
  # The CI prints this output in a public log.
  assert_not_contains 'an API that does not load shows no setting to the CI' "$(cat "$SANDBOX/deploy.out")" 'a-private-value'
  local details
  details="$(find "$KLASSO_ROOT/preprod/logs" -name 'load-*.log')"
  assert_eq 'but says where its details are' 'yes' "$([[ -n "$details" && "$(cat "$SANDBOX/deploy.out")" == *"$details"* ]] && echo yes || echo no)"
  assert_contains 'the reason stays on the server' "$(cat "$details")" 'RESEND_API_KEY'
  assert_eq 'where only the deployment account reads it' 'private' "$(is_private "$details")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_FAIL_LOAD=1
  run_deploy preprod "$SHA_A"
  assert_eq 'an API that does not load on a first deploy exits 6' 6 "$DEPLOY_CODE"
  assert_eq 'an API that does not load on a first deploy records nothing' 'absent' "$([[ -f "$KLASSO_ROOT/preprod/images.env" ]] && echo present || echo absent)"
  cleanup_sandbox
}

test_deploy_migrations() {
  echo 'deploy.sh: migrations'

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  run_deploy preprod "$SHA_B"
  local pull migrate up
  pull="$(call_position ' pull')"
  migrate="$(call_position 'prisma migrate deploy')"
  up="$(call_position ' up -d')"
  assert_eq 'migrates after the pull and before any container is replaced' 'yes' \
    "$([[ "$pull" -gt 0 && "$migrate" -gt "$pull" && "$up" -gt "$migrate" ]] && echo yes || echo "pull=$pull migrate=$migrate up=$up")"
  assert_contains 'migrates in a throwaway container' "$(grep 'prisma migrate deploy' "$STUB_LOG")" ' run --rm '
  assert_contains 'migrates with the new version, not the running one' "$(grep 'prisma migrate deploy' "$STUB_LOG")" 'images.next.env'
  assert_contains 'says which migrations it applied' "$(cat "$SANDBOX/deploy.out")" '20260101000000_unique_email'
  assert_eq 'a migration that worked leaves no details' 0 "$(find "$KLASSO_ROOT/preprod/logs" -name 'migration-*.log' | wc -l | tr -d ' ')"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_FAIL_MIGRATE=1
  run_deploy preprod "$SHA_B"
  assert_eq 'a failed migration exits 5' 5 "$DEPLOY_CODE"
  assert_not_contains 'a failed migration replaces no container' "$(cat "$STUB_LOG")" ' up -d'
  assert_contains 'a failed migration leaves the running version described' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_not_contains 'a failed migration never becomes the current version' "$(cat "$KLASSO_ROOT/preprod/images.env")" "$SHA_B"
  assert_eq 'a failed migration leaves no temporary file' 0 "$(find "$KLASSO_ROOT/preprod" -name 'images.next.env' | wc -l | tr -d ' ')"
  assert_contains 'a failed migration says that the site still runs' "$(cat "$SANDBOX/deploy.out")" 'still running'
  # The CI prints this output in a public log, and PostgreSQL quotes the row
  # that a migration stumbles on.
  assert_not_contains 'a failed migration shows nobody'"'"'s data to the CI' "$(cat "$SANDBOX/deploy.out")" 'parent.prive'
  assert_contains 'but says which one failed' "$(cat "$SANDBOX/deploy.out")" '20260101000000_unique_email'
  local details
  details="$(find "$KLASSO_ROOT/preprod/logs" -name 'migration-*.log')"
  assert_eq 'and where its details are' 'yes' "$([[ -n "$details" && "$(cat "$SANDBOX/deploy.out")" == *"$details"* ]] && echo yes || echo no)"
  assert_contains 'the details stay on the server' "$(cat "$details")" 'parent.prive'
  assert_eq 'where only the deployment account reads them' 'private' "$(is_private "$details")"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_FAIL_MIGRATE=1
  run_deploy preprod "$SHA_A"
  assert_eq 'a failed migration on a first deploy exits 5' 5 "$DEPLOY_CODE"
  assert_contains 'a failed migration on a first deploy stops what it started' "$(cat "$STUB_LOG")" ' down'
  assert_eq 'a failed migration on a first deploy records nothing' 'absent' "$([[ -f "$KLASSO_ROOT/preprod/images.env" ]] && echo present || echo absent)"
  cleanup_sandbox
}

test_deploy_disk_space() {
  echo 'deploy.sh: disk space'

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  export STUB_FREE_GB=2
  run_deploy preprod "$SHA_B"
  assert_eq 'too little free space exits 4' 4 "$DEPLOY_CODE"
  assert_not_contains 'too little free space downloads nothing' "$(cat "$STUB_LOG")" ' pull'
  assert_not_contains 'too little free space replaces nothing' "$(cat "$STUB_LOG")" ' up -d'
  assert_contains 'too little free space leaves the running version described' "$(cat "$KLASSO_ROOT/preprod/images.env")" "klasso-api:$SHA_A"
  assert_contains 'too little free space says how much is left' "$(cat "$SANDBOX/deploy.out")" '2 GB'
  cleanup_sandbox

  # Old Klasso images are the first thing to give back.
  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  local stale='cccccccccccccccccccccccccccccccccccccccc'
  export STUB_FREE_GB=2 STUB_FREE_GB_AFTER_PRUNE=9
  export STUB_IMAGES="$IMAGE_PREFIX-api:$SHA_A
$IMAGE_PREFIX-api:$stale
some-other-project:latest"
  run_deploy preprod "$SHA_B"
  assert_eq 'deploys once old Klasso images gave enough space back' 0 "$DEPLOY_CODE"
  assert_contains 'removes an unused Klasso image' "$(cat "$STUB_LOG")" "image rm $IMAGE_PREFIX-api:$stale"
  assert_not_contains 'never removes the running version' "$(cat "$STUB_LOG")" "image rm $IMAGE_PREFIX-api:$SHA_A"
  assert_not_contains 'never removes an image of another project' "$(cat "$STUB_LOG")" 'image rm some-other-project'
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  export STUB_FREE_GB=2
  KLASSO_MIN_FREE_GB=1 run_deploy preprod "$SHA_A"
  assert_eq 'the threshold can be lowered for one run' 0 "$DEPLOY_CODE"
  cleanup_sandbox
}

# A release directory as the API image ships it, identical to what is installed.
ship_release_files() {
  export STUB_RELEASE_FILES="$SANDBOX/release"
  export KLASSO_SYSTEMD_DIR="$SANDBOX/systemd"
  export KLASSO_CADDYFILE="$SANDBOX/Caddyfile"
  mkdir -p "$STUB_RELEASE_FILES/bin" "$STUB_RELEASE_FILES/systemd" "$STUB_RELEASE_FILES/caddy" "$KLASSO_SYSTEMD_DIR"
  cp "$BIN_DIR"/* "$STUB_RELEASE_FILES/bin/"
  echo 'services: {}' > "$STUB_RELEASE_FILES/compose.yml"
  cp "$STUB_RELEASE_FILES/compose.yml" "$KLASSO_ROOT/preprod/compose.yml"
  echo '[Unit]' > "$STUB_RELEASE_FILES/systemd/klasso-backup@.service"
  cp "$STUB_RELEASE_FILES/systemd/"* "$KLASSO_SYSTEMD_DIR/"
  printf '# a comment\nklasso.tn {\n\treverse_proxy 127.0.0.1:3300\n}\n' > "$STUB_RELEASE_FILES/caddy/klasso.caddy"
  printf 'other.example {\n\trespond ok\n}\n\nklasso.tn {\n\treverse_proxy 127.0.0.1:3300\n}\n' > "$KLASSO_CADDYFILE"
}

test_deploy_outdated_files() {
  echo 'deploy.sh: files the server must have'

  new_sandbox
  mount_disk
  install_env preprod
  ship_release_files
  run_deploy preprod "$SHA_A"
  assert_eq 'up-to-date files: deploys' 0 "$DEPLOY_CODE"
  assert_not_contains 'up-to-date files: no warning' "$(cat "$SANDBOX/deploy.out")" '::warning'
  assert_contains 'the container used to read the files is removed' "$(cat "$STUB_LOG")" 'rm stub-container'
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  ship_release_files
  echo 'services: { api: {} }' > "$STUB_RELEASE_FILES/compose.yml"
  echo '# newer' >> "$STUB_RELEASE_FILES/bin/backup.sh"
  echo '[Timer]' > "$STUB_RELEASE_FILES/systemd/klasso-watch.timer"
  printf 'klasso.tn {\n\theader X-New "1"\n}\n' > "$STUB_RELEASE_FILES/caddy/klasso.caddy"
  run_deploy preprod "$SHA_A"
  local warning
  warning="$(grep '^::warning' "$SANDBOX/deploy.out")"
  assert_eq 'outdated files do not stop the deployment' 0 "$DEPLOY_CODE"
  assert_contains 'reports an outdated compose.yml' "$warning" 'compose.yml'
  assert_contains 'reports an outdated script' "$warning" 'bin/backup.sh'
  assert_contains 'reports a unit that was never installed' "$warning" 'systemd/klasso-watch.timer'
  assert_contains 'reports an outdated Caddy configuration' "$warning" 'caddy/klasso.caddy'
  assert_not_contains 'does not report the files that are up to date' "$warning" 'bin/deploy.sh'
  assert_eq 'the installed compose.yml is never replaced by the CI' 'services: {}' "$(cat "$KLASSO_ROOT/preprod/compose.yml")"
  cleanup_sandbox

  # Images built before the files were shipped.
  new_sandbox
  mount_disk
  install_env preprod
  run_deploy preprod "$SHA_A"
  assert_eq 'an image without these files still deploys' 0 "$DEPLOY_CODE"
  assert_not_contains 'an image without these files raises no warning' "$(cat "$SANDBOX/deploy.out")" '::warning'
  cleanup_sandbox
  unset KLASSO_SYSTEMD_DIR KLASSO_CADDYFILE
}

test_deploy_survives_the_connection() {
  echo 'deploy.sh: dropped connection'
  command -v setsid > /dev/null 2>&1 || return 0

  new_sandbox
  mount_disk
  install_env preprod
  # The CI's end of the connection disappears at once: whoever reads the output
  # is gone, and the process that sshd started is killed.
  export KLASSO_PROBE_DELAY=1
  export STUB_PROBE='second-try'
  with_stubs bash "$BIN_DIR/deploy.sh" preprod "$SHA_A" > /dev/full 2>&1 &
  local client=$!
  local waited=0
  until grep -q ' up -d' "$STUB_LOG" 2> /dev/null || ((waited >= 50)); do
    sleep 0.1
    waited=$((waited + 1))
  done
  kill -KILL "$client" 2> /dev/null
  wait "$client" 2> /dev/null
  waited=0
  until grep -q 'deployed ' "$KLASSO_ROOT"/preprod/logs/deploy-*.log 2> /dev/null || ((waited >= 80)); do
    sleep 0.1
    waited=$((waited + 1))
  done
  assert_contains 'the deployment goes to its end without the CI' "$(cat "$KLASSO_ROOT"/preprod/logs/deploy-*.log 2> /dev/null)" "deployed $SHA_A"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  run_deploy preprod "$SHA_A"
  assert_contains 'the CI sees the output of the deployment' "$(cat "$SANDBOX/deploy.out")" "deployed $SHA_A"
  local index
  for index in $(seq 1 25); do
    : > "$KLASSO_ROOT/preprod/logs/deploy-20260101T0000$(printf '%02d' "$index")Z.log"
  done
  run_deploy preprod "$SHA_B"
  assert_eq 'only the last 20 deployment logs are kept' 20 "$(find "$KLASSO_ROOT/preprod/logs" -name 'deploy-*.log' | wc -l | tr -d ' ')"
  assert_contains 'the log of the last deployment is among them' "$(cat "$KLASSO_ROOT"/preprod/logs/*.log)" "deployed $SHA_B"
  cleanup_sandbox
}
