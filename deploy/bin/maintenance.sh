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
  reset-and-seed-demo)
    allowed_parameters=''
    required_parameters=''
    container_command='pnpm exec prisma migrate reset --force --skip-seed && pnpm exec prisma migrate deploy && pnpm exec prisma db seed'
    ;;
  reset-super-admin)
    allowed_parameters='SUPER_ADMIN_EMAIL SUPER_ADMIN_NEW_PASSWORD'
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
  set-tenant-admin)
    allowed_parameters='TENANT_SLUG ADMIN_EMAIL ADMIN_PASSWORD'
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
    allowed_parameters='TENANT_NAME DRY_RUN'
    required_parameters='TENANT_NAME'
    # Dry-run unless DRY_RUN is exactly "false".
    container_command='if [ "${DRY_RUN:-true}" = "false" ]; then set --; else set -- --dry-run; fi; pnpm exec tsx scripts/import-educakids.ts --ensure-tenant "$TENANT_NAME" --phase all "$@"'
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
