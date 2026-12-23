# shellcheck shell=bash
# Tests of the systemd units. Sourced by run.sh.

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
