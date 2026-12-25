# shellcheck shell=bash
# Tests of restore.sh and start.sh. Sourced by run.sh.

run_restore() { # args...
  # The process number lets the docker stub play a dropped connection.
  with_stubs bash -c 'echo "$$" > "$STUB_LOG.caller"; exec bash "$@"' sh "$BIN_DIR/restore.sh" "$@" > "$SANDBOX/restore.out" 2>&1
  RESTORE_CODE=$?
}

test_restore() {
  echo 'restore.sh'

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  local dump="$KLASSO_ROOT/prod/backups/a.dump"
  echo 'PGDMP-content' > "$dump"

  run_restore prod "$KLASSO_ROOT/prod/backups/absent.dump"
  assert_eq 'a missing dump is refused' 64 "$RESTORE_CODE"
  run_restore prod "$dump" --force
  assert_eq 'an unknown option is refused' 64 "$RESTORE_CODE"
  assert_eq 'and nothing was touched' '' "$(cat "$STUB_LOG")"

  run_restore prod "$dump"
  assert_eq 'a trial succeeds' 0 "$RESTORE_CODE"
  assert_eq 'the dump itself is restored' 'PGDMP-content' "$(cat "$STUB_LOG.restored")"
  assert_not_contains 'a trial stops nothing' "$(cat "$STUB_LOG")" ' stop '
  assert_not_contains 'a trial renames nothing' "$(cat "$STUB_LOG")" 'RENAME'
  assert_contains 'a trial removes its copy' "$(cat "$STUB_LOG")" 'dropdb'
  assert_contains 'a trial says what came back' "$(cat "$SANDBOX/restore.out")" '12'

  : > "$STUB_LOG"
  export STUB_FAIL_RESTORE=1
  run_restore prod "$dump" --replace
  assert_eq 'an unreadable dump fails' 1 "$RESTORE_CODE"
  assert_not_contains 'and never stops the site' "$(cat "$STUB_LOG")" ' stop '
  assert_contains 'and removes its copy' "$(cat "$STUB_LOG")" 'dropdb'
  unset STUB_FAIL_RESTORE

  : > "$STUB_LOG"
  export STUB_COUNT=0
  run_restore prod "$dump" --replace
  assert_eq 'a dump without any account is refused' 1 "$RESTORE_CODE"
  assert_not_contains 'and the site keeps its database' "$(cat "$STUB_LOG")" 'RENAME'
  unset STUB_COUNT

  : > "$STUB_LOG"
  run_restore prod "$dump" --replace
  assert_eq 'puts the restored database in service' 0 "$RESTORE_CODE"
  local restored stopped renamed migrated started
  restored="$(call_position 'pg_restore')"
  stopped="$(call_position ' stop ')"
  renamed="$(call_position 'RENAME')"
  migrated="$(call_position 'prisma migrate deploy')"
  started="$(call_position ' up -d')"
  assert_eq 'restores, stops, swaps, migrates, starts: in this order' 'yes' \
    "$([[ "$restored" -gt 0 && "$stopped" -gt "$restored" && "$renamed" -gt "$stopped" && "$migrated" -gt "$renamed" && "$started" -gt "$migrated" ]] && echo yes || echo "$restored $stopped $renamed $migrated $started")"
  assert_not_contains 'never drops the replaced database' "$(cat "$STUB_LOG")" 'dropdb'
  assert_contains 'says where the replaced database is' "$(cat "$SANDBOX/restore.out")" '_before_'

  # Whoever restores a backup does it over SSH, in a hurry.
  if command -v setsid > /dev/null 2>&1; then
    local moment
    for moment in ' stop ' 'RENAME' 'prisma migrate deploy'; do
      : > "$STUB_LOG"
      export STUB_HANG_UP="$moment"
      run_restore prod "$dump" --replace
      wait_for_text "$STUB_LOG" ' up -d'
      assert_eq "a connection lost during \"${moment# }\" does not stop the replacement half-way" 'yes' \
        "$([[ "$RESTORE_CODE" -ne 0 && "$(call_position 'RENAME')" -gt 0 && "$(call_position ' up -d')" -gt "$(call_position 'prisma migrate deploy')" ]] && echo yes || echo no)"
    done
    unset STUB_HANG_UP
    assert_eq 'its log stays on the server, for the deployment account only' 'private' \
      "$(is_private "$(find "$KLASSO_ROOT/prod/logs" -name 'restore-*.log' | sort | tail -n 1)")"
  fi

  : > "$STUB_LOG"
  export STUB_FAIL_STOP=1
  run_restore prod "$dump" --replace
  assert_eq 'containers that cannot be stopped are an error' 1 "$RESTORE_CODE"
  assert_not_contains 'the database in service is then left alone' "$(cat "$STUB_LOG")" 'RENAME'
  assert_contains 'and the site starts again' "$(cat "$STUB_LOG")" ' up -d'
  unset STUB_FAIL_STOP

  # To take back what one school lost, without touching the others.
  : > "$STUB_LOG"
  run_restore prod "$dump" --keep
  assert_eq 'a copy can be kept beside the database' 0 "$RESTORE_CODE"
  assert_not_contains 'it is not removed' "$(cat "$STUB_LOG")" 'dropdb'
  assert_not_contains 'nor put in service' "$(cat "$STUB_LOG")" 'RENAME'
  assert_contains 'and its name is given' "$(cat "$SANDBOX/restore.out")" 'klasso_restored_'

  # The monthly trial takes the most recent dump by itself.
  : > "$STUB_LOG"
  mkdir -p "$KLASSO_ROOT/prod/backups/daily"
  echo older > "$KLASSO_ROOT/prod/backups/daily/klasso-prod-20260101T020000Z.dump"
  echo newer > "$KLASSO_ROOT/prod/backups/daily/klasso-prod-20260102T020000Z.dump"
  run_restore prod latest
  assert_eq '"latest" restores the most recent dump' '0 newer' "$RESTORE_CODE $(cat "$STUB_LOG.restored")"
  rm "$KLASSO_ROOT"/prod/backups/daily/*
  run_restore prod latest
  assert_eq '"latest" without any dump fails' 64 "$RESTORE_CODE"
  local schema table unknown=''
  schema="$TESTS_DIR/../../apps/api/prisma/schema.prisma"
  for table in $(grep -oE 'count_rows [A-Za-z_]+' "$BIN_DIR/restore.sh" | cut -d ' ' -f 2 | sort -u); do
    grep -q "@@map(\"$table\")" "$schema" || unknown+=" $table"
  done
  assert_eq 'the tables it counts exist in the schema' '' "$unknown"
  assert_eq 'the CI cannot ask for a restoration' '0' "$(grep -c 'restore' "$BIN_DIR/klasso-ci")"
  cleanup_sandbox
}

test_start() {
  echo 'start.sh'

  new_sandbox
  install_env prod
  write_images prod "$SHA_A"
  with_stubs bash "$BIN_DIR/start.sh" prod > "$SANDBOX/start.out" 2>&1
  assert_eq 'starts nothing without the data disk' 70 "$?"
  assert_eq 'and does not even ask Docker' '' "$(cat "$STUB_LOG")"
  mount_disk
  with_stubs bash "$BIN_DIR/start.sh" prod > "$SANDBOX/start.out" 2>&1
  assert_eq 'starts the containers once the disk is there' 0 "$?"
  assert_contains 'without replacing those that run' "$(cat "$STUB_LOG")" ' up -d --no-recreate'
  cleanup_sandbox

  # When Docker starts before the disk, the API has been failing for a while:
  # Compose gives up on it at once, though it is about to recover.
  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  export STUB_FAIL_UP_COUNT=2
  with_stubs bash "$BIN_DIR/start.sh" prod > "$SANDBOX/start.out" 2>&1
  assert_eq 'tries again while the API recovers' 0 "$?"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  export STUB_FAIL_UP_COUNT=99
  with_stubs bash "$BIN_DIR/start.sh" prod > "$SANDBOX/start.out" 2>&1
  assert_eq 'and fails, so that an alert leaves, when it does not' 1 "$?"
  cleanup_sandbox
}
