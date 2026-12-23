# shellcheck shell=bash
# Tests of backup.sh. Sourced by run.sh.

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
