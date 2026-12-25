# shellcheck shell=bash
# Tests of maintenance.sh. Sourced by run.sh.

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
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=ecole-essai\nADMIN_EMAIL=admin@example.test\nADMIN_PASSWORD=s3cret-Value!\n'
  assert_eq 'accepts the parameters of set-tenant-admin' 0 "$MAINT_CODE"
  assert_contains 'forwards parameters by name only' "$(cat "$STUB_LOG")" '-e ADMIN_PASSWORD'
  assert_not_contains 'never puts a parameter value on the command line' "$(cat "$STUB_LOG")" 's3cret-Value!'

  # Who started the workflow, for the journal. Optional: see the two runs without.
  : > "$STUB_LOG"
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=ecole-essai\nADMIN_EMAIL=admin@example.test\nADMIN_PASSWORD=s3cret-Value!\nOPERATOR=someone\n'
  assert_eq 'set-tenant-admin accepts the name of the operator' 0 "$MAINT_CODE"
  assert_contains 'and gives it to the script' "$(cat "$STUB_LOG")" '-e OPERATOR'
  : > "$STUB_LOG"
  run_maintenance preprod reset-super-admin $'SUPER_ADMIN_NEW_PASSWORD=A-long-enough-passw0rd\nOPERATOR=someone\n'
  assert_eq 'reset-super-admin accepts the name of the operator' 0 "$MAINT_CODE"
  assert_contains 'and gives it to the script' "$(cat "$STUB_LOG")" '-e OPERATOR'

  : > "$STUB_LOG"
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=ecole-essai\nDATABASE_URL=postgres://elsewhere\n'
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
  run_maintenance preprod set-tenant-admin $'TENANT_SLUG=ecole-essai\nADMIN_EMAIL=admin@example.test\n'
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

  # Written again every night beside real schools: the task that empties the
  # whole database stays refused there, and this one takes no school to work on.
  install_env prod
  write_images prod "$SHA_A"
  : > "$STUB_LOG"
  run_maintenance prod reset-demo-tenants ''
  assert_eq 'reset-demo-tenants runs on prod' 0 "$MAINT_CODE"
  assert_contains 'it runs the script of the demo schools' "$(cat "$STUB_LOG")" 'scripts/reset-demo-tenants.ts'
  assert_not_contains 'it never resets the database' "$(cat "$STUB_LOG")" 'migrate reset'
  : > "$STUB_LOG"
  run_maintenance prod reset-demo-tenants $'TENANT_SLUG=ecole-essai\n'
  assert_eq 'it refuses the name of a school (64)' 64 "$MAINT_CODE"
  assert_eq 'and runs nothing then' '' "$(cat "$STUB_LOG")"
  run_maintenance prod reset-and-seed-demo ''
  assert_eq 'reset-and-seed-demo is still refused on prod (65)' 65 "$MAINT_CODE"

  # Every night in the database of the real schools: how long a session is kept
  # is in the code, and nobody can shorten it from here.
  : > "$STUB_LOG"
  run_maintenance prod purge-old-sessions ''
  assert_eq 'purge-old-sessions runs on prod' 0 "$MAINT_CODE"
  assert_contains 'it runs the script of the old sessions' "$(cat "$STUB_LOG")" 'scripts/purge-old-sessions.ts'
  assert_not_contains 'it never touches the schema' "$(cat "$STUB_LOG")" 'prisma migrate'
  : > "$STUB_LOG"
  run_maintenance prod purge-old-sessions $'DAYS=1\n'
  assert_eq 'it accepts no parameter (64)' 64 "$MAINT_CODE"
  assert_eq 'and removes nothing then' '' "$(cat "$STUB_LOG")"

  : > "$STUB_LOG"
  run_maintenance prod check-storage ''
  assert_eq 'check-storage runs on prod' 0 "$MAINT_CODE"
  assert_contains 'it runs the script that sends one file' "$(cat "$STUB_LOG")" 'scripts/check-storage.ts'

  # Writes in the files of every school: counting is the default.
  : > "$STUB_LOG"
  run_maintenance preprod backfill-student-links ''
  assert_eq 'backfill-student-links runs without parameters' 0 "$MAINT_CODE"
  assert_contains 'it runs the script' "$(cat "$STUB_LOG")" 'scripts/backfill-student-links.ts'
  assert_contains 'it only writes when DRY_RUN is exactly "false"' "$(cat "$STUB_LOG")" '"${DRY_RUN:-true}" = "false" ]; then set -- --apply'
  run_maintenance preprod backfill-student-links $'DRY_RUN=false\n'
  assert_eq 'backfill-student-links accepts DRY_RUN' 0 "$MAINT_CODE"
  assert_contains 'forwards DRY_RUN by name only' "$(cat "$STUB_LOG")" '-e DRY_RUN'
  run_maintenance preprod backfill-student-links $'SECOND_PARENTS=true\n'
  assert_eq 'it refuses to link the parents to review (64)' 64 "$MAINT_CODE"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  run_maintenance preprod purge-demo-fixtures ''
  assert_eq 'refuses to run before anything is deployed (66)' 66 "$MAINT_CODE"
  cleanup_sandbox
}
