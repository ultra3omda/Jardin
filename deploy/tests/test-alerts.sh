# shellcheck shell=bash
# Tests of notify.sh and watch.sh. Sourced by run.sh.

install_monitoring() {
  printf 'ALERT_EMAIL_TO=owner@example.com\nALERT_EMAIL_FROM=Klasso <alerts@example.com>\n' > "$KLASSO_ROOT/monitoring.env"
  printf 'RESEND_API_KEY=re_test_key\n' > "$KLASSO_ROOT/prod/app.env"
}

test_notify() {
  echo 'notify.sh'

  new_sandbox
  mount_disk
  install_env prod
  echo 'body' | with_stubs bash "$BIN_DIR/notify.sh" 'subject' > "$SANDBOX/notify.out" 2>&1
  assert_eq 'without an address, does nothing and does not fail' 0 "$?"
  assert_eq 'and calls nobody' '' "$(cat "$STUB_LOG")"
  assert_contains 'but says so' "$(cat "$SANDBOX/notify.out")" 'ALERT_EMAIL_TO'

  install_monitoring
  printf 'line "one"\nline\\two\ttab \033[31mred\n' | with_stubs bash "$BIN_DIR/notify.sh" 'A "quoted" subject' > "$SANDBOX/notify.out" 2>&1
  assert_eq 'sends the message' 0 "$?"
  assert_contains 'through Resend' "$(cat "$STUB_LOG")" 'https://api.resend.com/emails'
  assert_not_contains 'the key is not on the command line' "$(cat "$STUB_LOG")" 're_test_key'
  assert_contains 'the key is passed aside' "$(cat "$STUB_LOG.config")" 'Bearer re_test_key'
  assert_eq 'the message is valid JSON, whatever the text' \
    'Klasso <alerts@example.com>|owner@example.com|A "quoted" subject|line "one"/line\two tab [31mred' \
    "$(python3 -c 'import json, sys; m = json.load(open(sys.argv[1])); print("|".join([m["from"], m["to"][0], m["subject"], m["text"].strip().replace("\n", "/").replace("\t", " ")]))' "$STUB_LOG.body" 2>&1)"

  export STUB_DOWN='api.resend.com'
  echo 'body' | with_stubs bash "$BIN_DIR/notify.sh" 'subject' > "$SANDBOX/notify.out" 2>&1
  assert_eq 'a message that could not be sent is an error' 1 "$?"
  cleanup_sandbox
}

run_watch() {
  rm -f "$STUB_LOG.body"
  STATE_DIRECTORY="$SANDBOX/state" KLASSO_WATCH_ATTEMPTS=2 KLASSO_WATCH_DELAY=0 KLASSO_WATCH_TIMEOUT=1 \
    with_stubs bash "$BIN_DIR/watch.sh" > "$SANDBOX/watch.out" 2>&1
  WATCH_CODE=$?
  WATCH_MESSAGE="$(cat "$STUB_LOG.body" 2> /dev/null || true)"
}

test_watch() {
  echo 'watch.sh'

  new_sandbox
  mount_disk
  install_env prod
  install_monitoring
  mkdir -p "$KLASSO_ROOT/prod/backups/daily" "$SANDBOX/state"
  local dump="$KLASSO_ROOT/prod/backups/daily/klasso-prod-today.dump"
  echo dump > "$dump"

  run_watch
  assert_eq 'all is well: succeeds' 0 "$WATCH_CODE"
  assert_eq 'all is well: writes to nobody' '' "$WATCH_MESSAGE"

  export STUB_DOWN='https://api.klasso.tn/health'
  run_watch
  assert_contains 'an address that does not answer is reported' "$WATCH_MESSAGE" 'https://api.klasso.tn/health'
  assert_eq 'after a second try' 2 "$(grep -c 'https://api.klasso.tn/health' "$STUB_LOG" | awk '{print $1 - 1}')"
  run_watch
  assert_eq 'the same problem is reported once' '' "$WATCH_MESSAGE"
  export STUB_DOWN='https://klasso.tn/'
  run_watch
  assert_contains 'another problem is reported' "$WATCH_MESSAGE" 'https://klasso.tn/'
  unset STUB_DOWN
  run_watch
  assert_contains 'the end of the problems is reported' "$WATCH_MESSAGE" 'rétabli'
  run_watch
  assert_eq 'and reported once' '' "$WATCH_MESSAGE"

  export STUB_DOWN='https://api.klasso.tn/health'
  : > "$KLASSO_ROOT/prod/app.env"
  run_watch
  assert_eq 'a report that could not be sent is an error' 1 "$WATCH_CODE"
  install_monitoring
  run_watch
  assert_contains 'and is sent again at the next run' "$WATCH_MESSAGE" 'https://api.klasso.tn/health'
  unset STUB_DOWN
  run_watch

  export STUB_FREE_GB=2
  run_watch
  assert_contains 'a disk filling up is reported' "$WATCH_MESSAGE" 'isque'
  unset STUB_FREE_GB
  run_watch

  touch -d '40 hours ago' "$dump"
  run_watch
  assert_contains 'a missing backup is reported' "$WATCH_MESSAGE" 'auvegarde'
  touch "$dump"
  run_watch

  export STUB_EXPIRING='app.klasso.tn'
  run_watch
  assert_contains 'a certificate that is not renewed is reported' "$WATCH_MESSAGE" 'app.klasso.tn'
  assert_not_contains 'only that one' "$WATCH_MESSAGE" 'www.klasso.tn'
  unset STUB_EXPIRING
  run_watch

  # Four names that wait for ever would outlast the time systemd gives the
  # watch, and nothing would be reported.
  export STUB_MUTE='api.klasso.tn'
  local before="$SECONDS"
  run_watch
  assert_contains 'a server that accepts and never answers is reported' "$WATCH_MESSAGE" 'le certificat de api.klasso.tn'
  assert_eq 'without waiting for it' 'yes' "$([[ $((SECONDS - before)) -lt 10 ]] && echo yes || echo no)"
  unset STUB_MUTE

  # The data disk belongs to root: the account of the watch creates nothing there.
  assert_eq 'it writes nothing at the root of the data disk' '.klasso-disk monitoring.env prod' \
    "$(find "$KLASSO_ROOT" -mindepth 1 -maxdepth 1 -printf '%f\n' | sort | xargs)"
  cleanup_sandbox

  new_sandbox
  run_watch
  assert_eq 'a missing data disk is not silent' 70 "$WATCH_CODE"
  cleanup_sandbox
}
