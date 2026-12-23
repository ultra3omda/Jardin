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
  local day hour
  for day in 01 02 03 04 05 06 07 08 09; do
    echo old > "$daily/klasso-prod-202601${day}T020000Z.dump"
  done
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'backup exits 0' 0 "$?"
  assert_eq 'keeps the 7 most recent daily dumps' 7 "$(find "$daily" -name '*.dump' | wc -l | tr -d ' ')"
  assert_eq 'the oldest dump is rotated out' 'no' "$([[ -e "$daily/klasso-prod-20260101T020000Z.dump" ]] && echo yes || echo no)"
  assert_eq 'the new dump is not empty' 'yes' "$([[ -n "$(find "$daily" -name '*.dump' -newer "$KLASSO_ROOT/.klasso-disk" -size +0)" ]] && echo yes || echo no)"
  assert_contains 'dumps through the postgres service' "$(cat "$STUB_LOG")" 'exec -T postgres'
  assert_eq 'only the deployment account reads a dump' 'private' \
    "$(is_private "$(find "$daily" -name '*.dump' | sort | tail -n 1)")"
  assert_eq 'even while it is being written' '600' "$(cat "$STUB_LOG.dump-mode")"

  # Someone who worries takes several in a row: the older days must remain.
  local today
  today="$(date -u +%Y%m%d)"
  for hour in 01 02 03 04 05 06 07; do
    echo 'by hand' > "$daily/klasso-prod-${today}T${hour}0000Z.dump"
  done
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'dumps taken by hand the same day do not push the other days out' \
    '20260104 20260105 20260106 20260107 20260108 20260109' \
    "$(find "$daily" -name '*.dump' ! -name "*-${today}T*" -printf '%f\n' | sort | sed -E 's/.*-([0-9]{8})T.*/\1/' | xargs)"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  export STUB_DUMP='empty'
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'an empty dump is an error' 1 "$?"
  assert_eq 'an empty dump is not kept' 0 "$(find "$KLASSO_ROOT/prod/backups" -name '*.dump' | wc -l | tr -d ' ')"
  cleanup_sandbox

  # A dump taken while a deployment replaces PostgreSQL would be cut short.
  if command -v flock > /dev/null 2>&1; then
    new_sandbox
    mount_disk
    install_env prod
    write_images prod "$SHA_A"
    : > "$KLASSO_ROOT/prod/.lock"
    export STUB_LOCK_FILE="$KLASSO_ROOT/prod/.lock"
    with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
    assert_eq 'no deployment can start during the dump' 'held' "$(cat "$STUB_LOG.lock")"
    exec 8> "$KLASSO_ROOT/prod/.lock"
    flock 8
    with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
    assert_eq 'a dump does not start during a deployment' 75 "$?"
    exec 8>&-
    cleanup_sandbox
  fi

  # An outside service that expects this call notices a backup that never ran.
  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  printf 'BACKUP_HEARTBEAT_URL=https://heartbeat.example/abc\n' > "$KLASSO_ROOT/monitoring.env"
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_contains 'a finished backup calls the heartbeat address' "$(cat "$STUB_LOG")" 'https://heartbeat.example/abc'
  export STUB_DOWN='heartbeat.example'
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'an unreachable heartbeat does not fail the backup' 0 "$?"
  : > "$STUB_LOG"
  export STUB_DUMP='empty'
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_not_contains 'a failed backup never calls it' "$(cat "$STUB_LOG")" 'heartbeat.example'
  cleanup_sandbox
}

test_backup_offsite() {
  echo 'backup.sh: copy off the server'

  new_sandbox
  mount_disk
  install_env prod
  install_env preprod
  write_images prod "$SHA_A"
  write_images preprod "$SHA_A"
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'without an off-site bucket the backup still succeeds' 0 "$?"
  assert_contains 'but says that losing the server loses everything' "$(cat "$SANDBOX/backup.out")" 'no copy off the server'
  with_stubs bash "$BIN_DIR/backup.sh" preprod > "$SANDBOX/backup.out" 2>&1
  assert_not_contains 'preprod holds demonstration data: nothing to say' "$(cat "$SANDBOX/backup.out")" 'no copy off the server'
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env prod
  write_images prod "$SHA_A"
  printf 'AWS_ACCESS_KEY_ID=id\nAWS_SECRET_ACCESS_KEY=very-secret\nBACKUP_S3_BUCKET=bucket\nBACKUP_S3_ENDPOINT=https://s3.example\n' > "$KLASSO_ROOT/prod/backup.env"
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'refuses to send anything without the encryption key' 1 "$?"
  assert_not_contains 'and sends nothing' "$(cat "$STUB_LOG")" 's3 cp'
  assert_eq 'the local dump is kept all the same' 1 "$(find "$KLASSO_ROOT/prod/backups/daily" -name '*.dump' | wc -l | tr -d ' ')"

  rm -f "$KLASSO_ROOT"/prod/backups/daily/*
  printf 'a passphrase\n' > "$KLASSO_ROOT/backup.key"
  with_stubs bash "$BIN_DIR/backup.sh" prod > "$SANDBOX/backup.out" 2>&1
  assert_eq 'sends the copy' 0 "$?"
  local sent
  sent="$(grep 's3 cp' "$STUB_LOG")"
  assert_contains 'to the bucket, sorted by environment' "$sent" 's3://bucket/prod/'
  assert_contains 'the copy is encrypted' "$sent" '.dump.enc'
  assert_not_contains 'the credentials are not on the command line' "$sent" 'very-secret'
  assert_not_contains 'the tool that sends it is pinned' "$sent" ':latest'
  assert_eq 'the encrypted copy does not stay on the server' 0 "$(find "$KLASSO_ROOT/prod/backups" -name '*.enc' | wc -l | tr -d ' ')"
  cleanup_sandbox
}
