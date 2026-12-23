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
