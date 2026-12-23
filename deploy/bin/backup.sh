#!/usr/bin/env bash
# Dumps one environment's database, rotates local dumps, and optionally sends an
# encrypted copy off the server.
#
#   backup.sh <env>
#
# Local dumps: <env>/backups/daily (those of the last 7 days that have one) and
# <env>/backups/weekly (the last 4 Sundays). The off-site copy runs only when
# <env>/backup.env exists; it is encrypted with the key in $KLASSO_ROOT/backup.key
# before leaving.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly DAYS_TO_KEEP=7
readonly SUNDAYS_TO_KEEP=4
readonly SUNDAY=7
readonly AWS_CLI_IMAGE="${KLASSO_AWS_CLI_IMAGE:-amazon/aws-cli:2.44.7}"
readonly HEARTBEAT_TIMEOUT_SECONDS=10

env="${1:-}"
require_env "$env"
require_disk
require_installed "$env"
require_deployed "$env"

# A dump is the whole database: from its first byte, for this account only.
umask 077

dir="$(env_dir "$env")"
daily_dir="$dir/backups/daily"
weekly_dir="$dir/backups/weekly"
mkdir -p "$daily_dir" "$weekly_dir"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
dump="$daily_dir/klasso-$env-$stamp.dump"
partial="$dump.partial"
trap 'rm -f "$partial"' EXIT

lock_environment "$env"
# The credentials stay inside the container: pg_dump reads them from the
# postgres service's own environment.
# shellcheck disable=SC2016  # expanded by the container's shell, not this one
compose "$env" exec -T postgres sh -c 'pg_dump --format=custom --username "$POSTGRES_USER" --dbname "$POSTGRES_DB"' > "$partial"
unlock_environment

[[ -s "$partial" ]] || die 1 "database dump of $env is empty"
mv "$partial" "$dump"
log "wrote $dump"

if [[ "$(date -u +%u)" == "$SUNDAY" ]]; then
  cp -p "$dump" "$weekly_dir/"
fi

# Counts days, not files: several dumps taken by hand the same day must not push
# the older days out.
rotate() { # directory days-to-keep
  local days=0 previous='' file day
  while IFS= read -r file; do
    day="${file%T*}"
    if [[ "$day" != "$previous" ]]; then
      days=$((days + 1))
      previous="$day"
    fi
    ((days > $2)) || continue
    rm -f "$1/$file"
  done < <(find "$1" -maxdepth 1 -type f -name '*.dump' -printf '%f\n' | sort -r)
}
rotate "$daily_dir" "$DAYS_TO_KEEP"
rotate "$weekly_dir" "$SUNDAYS_TO_KEEP"

# Tells an outside service that the backup is done. That service writes to the
# owner when the call does not come, whatever the reason: server down included.
send_heartbeat() {
  local settings="$KLASSO_ROOT/monitoring.env" url=''
  if [[ -f "$settings" ]]; then
    url="$(read_setting "$settings" BACKUP_HEARTBEAT_URL || true)"
  fi
  [[ "$env" == 'prod' && -n "$url" ]] || return 0
  curl --fail --silent --show-error --output /dev/null --max-time "$HEARTBEAT_TIMEOUT_SECONDS" "$url" \
    || log 'the backup is done but the heartbeat address did not answer'
}

offsite_settings="$dir/backup.env"
if [[ ! -f "$offsite_settings" ]]; then
  if [[ "$env" == 'prod' ]]; then
    log 'no copy off the server: losing this server would lose the database and its backups (docs/deploy/vps.md)'
  fi
  send_heartbeat
  exit 0
fi

key_file="$KLASSO_ROOT/backup.key"
[[ -s "$key_file" ]] || die 1 'off-site copy is configured but the encryption key is missing'

bucket="$(read_setting "$offsite_settings" BACKUP_S3_BUCKET)"
endpoint="$(read_setting "$offsite_settings" BACKUP_S3_ENDPOINT)"
encrypted="$dump.enc"
trap 'rm -f "$partial" "$encrypted"' EXIT

openssl enc -aes-256-cbc -pbkdf2 -salt -pass "file:$key_file" -in "$dump" -out "$encrypted"
docker run --rm \
  --env-file "$offsite_settings" \
  --volume "$encrypted:/backup/$(basename "$encrypted"):ro" \
  "$AWS_CLI_IMAGE" \
  s3 cp "/backup/$(basename "$encrypted")" "s3://$bucket/$env/$(basename "$encrypted")" --endpoint-url "$endpoint"
log "sent $(basename "$encrypted") off-site"
send_heartbeat
