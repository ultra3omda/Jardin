# shellcheck shell=bash
# Tests of the task import-educakids of maintenance.sh. Sourced by run.sh.

readonly IMPORT_TARGET=$'TENANT_SLUG=ecole-essai\nTENANT_NAME=École Essai\n'

# Sends the parameters, one empty line, then the export as a tarball.
run_import() { # env parameters -> sets MAINT_CODE
  {
    printf '%s\n' "$2"
    tar -czf - -C "$SANDBOX/export" .
  } > "$SANDBOX/import-input"
  : > "$STUB_LOG"
  with_stubs bash "$BIN_DIR/maintenance.sh" "$1" import-educakids < "$SANDBOX/import-input" > "$SANDBOX/maint.out" 2>&1
  MAINT_CODE=$?
}

# Runs what the container would run, with `pnpm` replaced by a recorder: prints
# the arguments that reach the script, between brackets.
script_arguments() { # KEY=value...
  local command
  command="$(cat "$STUB_LOG")"
  mkdir -p "$SANDBOX/recorder"
  printf '#!/bin/sh\nprintf "[%%s]" "$@"\n' > "$SANDBOX/recorder/pnpm"
  chmod +x "$SANDBOX/recorder/pnpm"
  env "$@" PATH="$SANDBOX/recorder:$PATH" sh -c "${command#*tools sh -c }"
}

count_leftovers() { # env
  find "$KLASSO_ROOT/$1" -maxdepth 1 -name '.import.*' | wc -l | tr -d ' '
}

test_import() {
  echo 'maintenance.sh import-educakids'

  new_sandbox
  mount_disk
  install_env preprod
  write_images preprod "$SHA_A"
  install_env prod
  write_images prod "$SHA_A"
  mkdir -p "$SANDBOX/export/data"
  echo '[]' > "$SANDBOX/export/data/students.json"

  run_import preprod "$IMPORT_TARGET"
  assert_eq 'accepts parameters followed by a payload' 0 "$MAINT_CODE"
  assert_contains 'mounts the export read-only where the script reads it' "$(cat "$STUB_LOG")" ':/repo/tools/educakids-export/output:ro'
  assert_contains 'forwards the name of the school by name only' "$(cat "$STUB_LOG")" '-e TENANT_NAME'
  assert_not_contains 'keeps the name of the school off the command line' "$(cat "$STUB_LOG")" 'Essai'
  assert_not_contains 'keeps its address off the command line' "$(cat "$STUB_LOG")" 'ecole-essai'
  assert_eq 'the export does not outlive the task' 0 "$(count_leftovers preprod)"

  local script='[exec][tsx][scripts/import-educakids.ts]'
  assert_eq 'simulates, and names the school twice' \
    "${script}[--slug][ecole-essai][--name][École Essai]" \
    "$(script_arguments TENANT_SLUG=ecole-essai TENANT_NAME='École Essai')"
  assert_eq 'only writes when DRY_RUN is exactly "false"' \
    "${script}[--slug][ecole-essai][--name][École Essai]" \
    "$(script_arguments TENANT_SLUG=ecole-essai TENANT_NAME='École Essai' DRY_RUN=False)"
  assert_eq 'passes the options that are filled in' \
    "${script}[--slug][ecole-essai][--name][École Essai][--school-year][2026-2027][--default-sex][F][--accept][unknown-sex:3][--apply]" \
    "$(script_arguments TENANT_SLUG=ecole-essai TENANT_NAME='École Essai' SCHOOL_YEAR=2026-2027 DEFAULT_SEX=F ACCEPT=unknown-sex:3 DRY_RUN=false)"
  assert_eq 'leaves out the ones that are empty' \
    "${script}[--slug][ecole-essai][--name][École Essai]" \
    "$(script_arguments TENANT_SLUG=ecole-essai TENANT_NAME='École Essai' SCHOOL_YEAR= DEFAULT_SEX= ACCEPT= DRY_RUN=)"
  assert_eq 'a value stays one argument, whatever it holds' \
    "${script}[--slug][ecole-essai][--name][\" --apply \$(echo pwned) ;]" \
    "$(script_arguments TENANT_SLUG=ecole-essai TENANT_NAME='" --apply $(echo pwned) ;')"

  run_import prod "$IMPORT_TARGET"$'SCHOOL_YEAR=2026-2027\nDEFAULT_SEX=F\nACCEPT=unknown-sex:3\nDRY_RUN=false\n'
  assert_eq 'imports for real on prod' 0 "$MAINT_CODE"

  # Preprod holds invented people only: test accounts can read all of it.
  run_import preprod "$IMPORT_TARGET"$'DRY_RUN=false\n'
  assert_eq 'a real import on preprod is refused (65)' 65 "$MAINT_CODE"
  assert_eq 'runs nothing for the refused import' '' "$(cat "$STUB_LOG")"
  run_import preprod "$IMPORT_TARGET"$'DRY_RUN=true\n'
  assert_eq 'a simulation on preprod is accepted' 0 "$MAINT_CODE"

  run_import prod $'TENANT_NAME=École Essai\n'
  assert_eq 'an import without the address of the school is refused (64)' 64 "$MAINT_CODE"
  run_import prod $'TENANT_SLUG=ecole-essai\n'
  assert_eq 'an import without the name of the school is refused (64)' 64 "$MAINT_CODE"
  run_import prod "$IMPORT_TARGET"$'DATABASE_URL=postgres://elsewhere\n'
  assert_eq 'a parameter that is not allowed is refused (64)' 64 "$MAINT_CODE"
  assert_eq 'runs nothing when a parameter is refused' '' "$(cat "$STUB_LOG")"

  # The payload is untrusted too: same rules as a mobile bundle.
  : > "$STUB_LOG"
  mkdir -p "$SANDBOX/evil-export"
  echo 'pwned' > "$SANDBOX/evil-export/payload"
  {
    printf '%s\n' "$IMPORT_TARGET"
    tar -czPf - -C "$SANDBOX/evil-export" --transform 's,^payload$,../evil,' payload
  } > "$SANDBOX/evil-input"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/evil-input" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'an import payload with a ../ member is refused (65)' 65 "$?"
  assert_eq 'nothing is written outside the import directory' 0 "$(find "$KLASSO_ROOT" -name evil | wc -l | tr -d ' ')"
  assert_eq 'runs nothing for the refused payload' '' "$(cat "$STUB_LOG")"

  printf '%s\nthis is not a tarball' "$IMPORT_TARGET" > "$SANDBOX/bad-input"
  with_stubs bash "$BIN_DIR/maintenance.sh" preprod import-educakids < "$SANDBOX/bad-input" > "$SANDBOX/maint.out" 2>&1
  assert_eq 'a payload that is not a tarball is refused (65)' 65 "$?"
  assert_eq 'runs nothing when the payload is refused' '' "$(cat "$STUB_LOG")"
  assert_eq 'a refused payload is cleaned up too' 0 "$(count_leftovers preprod)"
  cleanup_sandbox
}
