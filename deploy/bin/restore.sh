#!/usr/bin/env bash
# Restores a dump written by backup.sh. For administrators: the CI has no way to
# call it.
#
#   restore.sh <env> <dump>             trial: restores beside the database in
#                                       service, counts what came back, removes
#                                       the copy. Nothing changes for visitors.
#                                       `latest` stands for the last daily dump;
#                                       klasso-restore-check@.timer does this
#                                       every month.
#   restore.sh <env> <dump> --replace   same, then puts the copy in service. The
#                                       replaced database is kept, renamed.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

env="${1:-}"
dump="${2:-}"
mode="${3:-trial}"
require_env "$env"
if [[ "$dump" == 'latest' ]]; then
  dump="$(find "$(env_dir "$env")/backups/daily" -maxdepth 1 -type f -name '*.dump' 2> /dev/null | sort | tail -n 1)"
fi
[[ -f "$dump" && -s "$dump" ]] || die "$EXIT_USAGE" 'usage: restore.sh <env> <dump file> [--replace]'
case "$mode" in
  trial | --replace) ;;
  *) die "$EXIT_USAGE" "unknown option: $mode" ;;
esac
require_disk
require_installed "$env"
require_deployed "$env"
lock_environment "$env"

stamp="$(date -u +%Y%m%d_%H%M%S)"
copy="klasso_restored_$stamp"
replaced="klasso_before_$stamp"

# Runs a script in the postgres container, which knows the credentials. The
# arguments reach it as $1, $2…, never as part of its text.
in_postgres() { # script args...
  compose "$env" exec -T postgres sh -ec "$1" sh "${@:2}"
}

remove_copy() {
  # shellcheck disable=SC2016  # expanded by the container's shell, not this one
  in_postgres 'dropdb --if-exists --force --username "$POSTGRES_USER" "$1"' "$copy" < /dev/null \
    || log "could not remove the copy $copy"
}

count_rows() { # table
  # shellcheck disable=SC2016
  in_postgres 'psql --username "$POSTGRES_USER" --dbname "$1" --no-align --tuples-only --command "SELECT count(*) FROM \"$2\""' "$copy" "$1" < /dev/null
}

log "restoring $dump beside the database of $env"
trap remove_copy EXIT
# shellcheck disable=SC2016
in_postgres 'createdb --username "$POSTGRES_USER" "$1"' "$copy" < /dev/null
# shellcheck disable=SC2016
in_postgres 'pg_restore --exit-on-error --no-owner --username "$POSTGRES_USER" --dbname "$1"' "$copy" < "$dump" \
  || die 1 'this dump cannot be restored: the database in service was not touched'

accounts="$(count_rows users)"
log "restored: $(count_rows tenants) schools, $accounts accounts, $(count_rows students) pupils"
[[ "$accounts" =~ ^[1-9][0-9]*$ ]] || die 1 'no account in this dump: the database in service was not touched'

if [[ "$mode" == 'trial' ]]; then
  log 'trial successful: this dump can be restored'
  exit 0
fi

log "stopping the site and the API of $env"
compose "$env" stop web api
# shellcheck disable=SC2016
if ! in_postgres '
  psql --username "$POSTGRES_USER" --dbname postgres --set ON_ERROR_STOP=1 --quiet --single-transaction <<SQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN (\$\$$POSTGRES_DB\$\$, \$\$$1\$\$) \\g /dev/null
ALTER DATABASE "$POSTGRES_DB" RENAME TO "$2";
ALTER DATABASE "$1" RENAME TO "$POSTGRES_DB";
SQL' "$copy" "$replaced" < /dev/null; then
  log 'the databases could not be swapped: starting again on the previous one'
  compose "$env" up -d
  exit 1
fi
trap - EXIT

# The dump may come from an older version than the one deployed.
compose "$env" run --rm -T api node_modules/.bin/prisma migrate deploy \
  || log 'the migrations failed: the API may not start, see docs/deploy/vps.md, "Restaurer"'
compose "$env" up -d
log "the restored database of $env is in service"
log "the replaced one is kept as $replaced: remove it once everything has been checked"
