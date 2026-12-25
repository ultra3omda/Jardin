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
  assert_eq 'a failed backup writes to the owner' 'klasso-alert@%n.service' "$(unit_value "$service" OnFailure)"

  local name
  for name in klasso-stack@ klasso-watch klasso-alert@ klasso-restore-check@ klasso-demo-reset@ klasso-purge@; do
    service="$unit_dir/$name.service"
    assert_eq "$name: runs once per activation" 'oneshot' "$(unit_value "$service" Type)"
    assert_eq "$name: runs as the deployment user" 'klasso-deploy' "$(unit_value "$service" User)"
    assert_eq "$name: cannot gain rights" 'true' "$(unit_value "$service" NoNewPrivileges)"
    assert_eq "$name: a run that hangs is stopped" 'yes' "$([[ -n "$(unit_value "$service" TimeoutStartSec)" ]] && echo yes || echo no)"
    assert_eq "$name: runs a script that exists" 'yes' \
      "$([[ -x "$BIN_DIR/$(unit_value "$service" ExecStart | sed 's#^/mnt/klasso/bin/##; s/ .*//')" ]] && echo yes || echo no)"
  done

  service="$unit_dir/klasso-stack@.service"
  assert_eq 'the containers start once the data disk is mounted' '/mnt/klasso' "$(unit_value "$service" RequiresMountsFor)"
  assert_eq 'and once Docker runs' 'docker.service' "$(unit_value "$service" After)"
  assert_contains 'at boot, and when the disk comes back later' "$(unit_value "$service" WantedBy)" 'mnt-klasso.mount'
  assert_contains 'at boot' "$(unit_value "$service" WantedBy)" 'multi-user.target'

  # An alert about a failed alert would never end.
  assert_eq 'the alert has no alert of its own' '' "$(unit_value "$unit_dir/klasso-alert@.service" OnFailure)"
  assert_contains 'the alert can read the journal of the failed unit' \
    "$(unit_value "$unit_dir/klasso-alert@.service" SupplementaryGroups)" 'systemd-journal'

  # A server that starts is not a server in trouble.
  assert_eq 'the watch leaves the server five minutes to start' '5min' "$(unit_value "$unit_dir/klasso-watch.timer" OnBootSec)"
  assert_eq 'then runs every five minutes' '5min' "$(unit_value "$unit_dir/klasso-watch.timer" OnUnitActiveSec)"
  assert_eq 'and no fixed hour can start it earlier' '' "$(unit_value "$unit_dir/klasso-watch.timer" OnCalendar)"
  assert_eq 'systemd gives it a folder of its own' 'klasso-watch' "$(unit_value "$unit_dir/klasso-watch.service" StateDirectory)"
  assert_eq 'a watch that cannot run writes to the owner' 'klasso-alert@%n.service' \
    "$(unit_value "$unit_dir/klasso-watch.service" OnFailure)"
  assert_eq 'the same alert leaves a limited number of times' 'yes' \
    "$([[ -n "$(unit_value "$unit_dir/klasso-alert@.service" StartLimitIntervalSec)" && "$(unit_value "$unit_dir/klasso-alert@.service" StartLimitBurst)" -le 5 ]] && echo yes || echo no)"
  assert_eq 'a backup is tried every month' 'monthly' "$(unit_value "$unit_dir/klasso-restore-check@.timer" OnCalendar)"
  assert_eq 'a failed trial writes to the owner' 'klasso-alert@%n.service' \
    "$(unit_value "$unit_dir/klasso-restore-check@.service" OnFailure)"

  service="$unit_dir/klasso-demo-reset@.service"
  timer="$unit_dir/klasso-demo-reset@.timer"
  assert_eq 'the demo schools are written again every night, at 03:30 in Tunis' \
    '*-*-* 03:30:00 Africa/Tunis' "$(unit_value "$timer" OnCalendar)"
  assert_eq 'and at the next start when the server was down' 'true' "$(unit_value "$timer" Persistent)"
  assert_eq 'by the service of the same instance' 'klasso-demo-reset@%i.service' "$(unit_value "$timer" Unit)"
  assert_eq 'which only knows the task of the demo schools' \
    '/mnt/klasso/bin/maintenance.sh %i reset-demo-tenants' "$(unit_value "$service" ExecStart)"
  assert_eq 'it is skipped when the data disk is not mounted' \
    '/mnt/klasso/.klasso-disk' "$(unit_value "$service" ConditionPathExists)"
  assert_contains 'after a restart, it waits for the containers' "$(unit_value "$service" After)" 'klasso-stack@%i.service'
  assert_eq 'a night without a reset writes to the owner' 'klasso-alert@%n.service' "$(unit_value "$service" OnFailure)"

  service="$unit_dir/klasso-purge@.service"
  timer="$unit_dir/klasso-purge@.timer"
  assert_eq 'the old sessions go every night, at 04:30 in Tunis' \
    '*-*-* 04:30:00 Africa/Tunis' "$(unit_value "$timer" OnCalendar)"
  assert_eq 'and at the next start when the server was down' 'true' "$(unit_value "$timer" Persistent)"
  assert_eq 'by the service of the same instance' 'klasso-purge@%i.service' "$(unit_value "$timer" Unit)"
  assert_eq 'which only knows that task' \
    '/mnt/klasso/bin/maintenance.sh %i purge-old-sessions' "$(unit_value "$service" ExecStart)"
  assert_eq 'it is skipped when the data disk is not mounted' \
    '/mnt/klasso/.klasso-disk' "$(unit_value "$service" ConditionPathExists)"
  assert_contains 'after a restart, it waits for the containers' "$(unit_value "$service" After)" 'klasso-stack@%i.service'
  assert_eq 'a night without a purge writes to the owner' 'klasso-alert@%n.service' "$(unit_value "$service" OnFailure)"

  for timer in "$unit_dir"/*.timer; do
    assert_eq "$(basename "$timer") can be enabled" 'timers.target' "$(unit_value "$timer" WantedBy)"
  done
}
