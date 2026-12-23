# shellcheck shell=bash
# Tests of deploy.sh. Sourced by run.sh.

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
  assert_contains 'pulls the application images only: PostgreSQL is pinned' "$(cat "$STUB_LOG")" ' pull api web'
  assert_contains 'records the release for error reports' "$(cat "$KLASSO_ROOT/preprod/images.env")" "KLASSO_RELEASE=$SHA_B"
  # Replaced together, both stay down until both have stopped.
  local api site
  api="$(call_position ' up -d --wait api')"
  site="$(call_position ' up -d --remove-orphans')"
  assert_eq 'replaces the API, then the site once the API answers' 'yes' \
    "$([[ "$api" -gt 0 && "$site" -gt "$api" ]] && echo yes || echo "api=$api site=$site")"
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
  assert_eq 'rollback puts the previous API back' 2 "$(grep -c ' up -d --wait api' "$STUB_LOG")"
  assert_eq 'rollback puts the previous site back' 2 "$(grep -c ' up -d --remove-orphans' "$STUB_LOG")"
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
  assert_eq 'a failing "up" is followed by a restoring "up"' 2 "$(grep -c ' up -d --wait api' "$STUB_LOG")"
  assert_eq 'an API that does not start leaves the site alone until the rollback' 1 "$(grep -c ' up -d --remove-orphans' "$STUB_LOG")"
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
