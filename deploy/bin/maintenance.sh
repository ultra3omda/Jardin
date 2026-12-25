#!/usr/bin/env bash
# Runs one maintenance task in a throwaway container of the `tools` image, on
# the environment's private network (the database is not reachable otherwise).
#
#   maintenance.sh <env> <task>   < parameters
#
# Standard input: `KEY=value` lines, then an optional empty line followed by a
# gzip tar payload (import-educakids only). Parameter names are checked against
# the task's allow-list; their values travel as environment variables and never
# appear on a command line.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly MAX_PARAMETER_LENGTH=1024
readonly MAX_PAYLOAD_BYTES=$((100 * 1024 * 1024))
readonly IMPORT_DATA_MOUNT='/repo/tools/educakids-export/output'

env="${1:-}"
task="${2:-}"
require_env "$env"
require_task "$task"
require_task_allowed "$env" "$task"
require_disk
require_installed "$env"
require_deployed "$env"

# Per task: the parameters it accepts, and the command run inside the
# container. Commands are constants; parameters reach them as "$NAME".
case "$task" in
  seed-demo)
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec prisma migrate deploy && pnpm exec prisma db seed'
    ;;
  reset-demo-tenants)
    # Allowed beside real schools: the script holds the names of both demo
    # schools and takes no other. Runs every night, see klasso-demo-reset@.timer.
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec tsx scripts/reset-demo-tenants.ts'
    ;;
  reset-and-seed-demo)
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec prisma migrate reset --force --skip-seed && pnpm exec prisma migrate deploy && pnpm exec prisma db seed'
    ;;
  reset-super-admin)
    # OPERATOR: who asked for it, for the journal. Not known to someone who runs
    # the task by hand, so never required.
    allowed_parameters='SUPER_ADMIN_EMAIL SUPER_ADMIN_NEW_PASSWORD OPERATOR'
    # Without a password the script generates one and PRINTS it; this output
    # is relayed to a CI log, which is public.
    required_parameters='SUPER_ADMIN_NEW_PASSWORD'
    container_command='pnpm exec prisma migrate deploy && pnpm exec tsx scripts/reset-super-admin-password.ts'
    ;;
  purge-demo-fixtures)
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec tsx scripts/purge-demo-fixtures.ts'
    ;;
  purge-old-sessions)
    # In every school, by dates alone. How long each thing is kept is in the
    # code: nothing is accepted here. Runs every night, see klasso-purge@.timer.
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec tsx scripts/purge-old-sessions.ts'
    ;;
  check-storage)
    # Sends one small file to the storage, always the same, the way a browser
    # does. Fails when something is left to set.
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec tsx scripts/check-storage.ts'
    ;;
  set-tenant-admin)
    allowed_parameters='TENANT_SLUG ADMIN_EMAIL ADMIN_PASSWORD OPERATOR'
    required_parameters='TENANT_SLUG ADMIN_EMAIL ADMIN_PASSWORD'
    container_command='pnpm exec tsx scripts/set-tenant-admin-password.ts --slug "$TENANT_SLUG" --email "$ADMIN_EMAIL"'
    ;;
  backfill-student-links)
    # Counts only, unless DRY_RUN is exactly "false". The script's option that
    # also links the parents to review is not offered: a school decides on those.
    allowed_parameters='DRY_RUN'
    required_parameters=''
    container_command='if [ "${DRY_RUN:-true}" = "false" ]; then set -- --apply; else set --; fi; pnpm exec tsx scripts/backfill-student-links.ts "$@"'
    ;;
  import-educakids)
    # The school is named twice, by its address and by its name: the script
    # compares them. A simulation unless DRY_RUN is exactly "false".
    allowed_parameters='TENANT_SLUG TENANT_NAME SCHOOL_YEAR DEFAULT_SEX ACCEPT DRY_RUN'
    required_parameters='TENANT_SLUG TENANT_NAME'
    container_command='
      set -- --slug "$TENANT_SLUG" --name "$TENANT_NAME"
      [ -z "${SCHOOL_YEAR:-}" ] || set -- "$@" --school-year "$SCHOOL_YEAR"
      [ -z "${DEFAULT_SEX:-}" ] || set -- "$@" --default-sex "$DEFAULT_SEX"
      [ -z "${ACCEPT:-}" ] || set -- "$@" --accept "$ACCEPT"
      [ "${DRY_RUN:-true}" != "false" ] || set -- "$@" --apply
      pnpm exec tsx scripts/import-educakids.ts "$@"'
    ;;
esac

is_allowed_parameter() { # name
  local allowed
  for allowed in $allowed_parameters; do
    [[ "$allowed" == "$1" ]] && return 0
  done
  return 1
}

docker_arguments=()
while IFS= read -r line; do
  [[ -z "$line" ]] && break
  [[ "$line" =~ ^[A-Z][A-Z0-9_]*= ]] || die "$EXIT_USAGE" 'malformed parameter line (expected KEY=value)'
  name="${line%%=*}"
  value="${line#*=}"
  is_allowed_parameter "$name" || die "$EXIT_USAGE" "parameter $name is not accepted by $task"
  ((${#value} <= MAX_PARAMETER_LENGTH)) || die "$EXIT_USAGE" "parameter $name is too long"
  export "$name=$value"
  docker_arguments+=(-e "$name")
done

for name in $required_parameters; do
  [[ -n "${!name:-}" ]] || die "$EXIT_USAGE" "parameter $name is required by $task"
done

# Preprod holds invented people only: unreviewed code and test accounts read it.
if [[ "$task" == 'import-educakids' && "$env" != 'prod' && "${DRY_RUN:-true}" == 'false' ]]; then
  die "$EXIT_FORBIDDEN" 'a real import holds personal data: it only runs on prod'
fi

if [[ "$task" == 'import-educakids' ]]; then
  work_dir="$(mktemp -d "$(env_dir "$env")/.import.XXXXXX")"
  # The export holds personal data: it never outlives the task.
  trap 'rm -rf "$work_dir"' EXIT
  head -c "$MAX_PAYLOAD_BYTES" > "$work_dir/payload.tar.gz"
  mkdir "$work_dir/output"
  extract_untrusted_archive "$work_dir/payload.tar.gz" "$work_dir/output"
  docker_arguments+=(-v "$work_dir/output:$IMPORT_DATA_MOUNT:ro")
fi

log "running $task on $env"
compose "$env" --profile tools run --rm -T "${docker_arguments[@]}" tools sh -c "$container_command"
