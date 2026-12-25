#!/usr/bin/env bash
# Deploys the images built for one commit on one environment.
#
#   deploy.sh <env> <sha>
#
# Exit codes:
#   0  deployed and healthy
#   1  the new version did not start or failed its probes; previous version restored
#   2  same on a first deployment (nothing to restore): stack stopped
#   3  the images could not be pulled; nothing was changed
#   4  not enough free disk space; nothing was changed
#   5  the database migration failed; the running version was not touched
#   6  the new API does not load; nothing was changed
#   64 / 66 / 70 / 75  bad arguments / not installed / data disk missing / busy
#
# Rolling back restores the previous images only. Database migrations applied
# by the failed version are not undone, which is why migrations must stay
# backward compatible: the previous version also runs on the new schema for the
# few seconds between the migration and the replacement of the containers.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly PROBE_ATTEMPTS="${KLASSO_PROBE_ATTEMPTS:-30}"
readonly PROBE_DELAY_SECONDS="${KLASSO_PROBE_DELAY:-2}"
readonly PROBE_TIMEOUT_SECONDS=5
readonly WEB_PROBE_PATH='/fr'
readonly API_PROBE_PATH='/health'
# Reads nearly every file the API needs to start, and checks its settings, without
# starting it. Leaving right after `require` would miss a refused setting, which is
# reported a moment later.
readonly LOAD_API="require('./dist/app.module'); setImmediate(() => process.exit());"
# Room for one more set of images, unpacked, plus what the rest of the server
# needs to keep working: the disk is shared with other projects.
readonly MIN_FREE_GB="${KLASSO_MIN_FREE_GB:-4}"
readonly SYSTEMD_DIR="${KLASSO_SYSTEMD_DIR:-/etc/systemd/system}"
readonly CADDYFILE="${KLASSO_CADDYFILE:-/etc/caddy/Caddyfile}"
readonly EXIT_ROLLED_BACK=1
readonly EXIT_STOPPED=2
readonly EXIT_PULL_FAILED=3
readonly EXIT_NO_SPACE=4
readonly EXIT_MIGRATION_FAILED=5
readonly EXIT_DOES_NOT_LOAD=6

env="${1:-}"
sha="${2:-}"
require_env "$env"
require_sha "$sha"
require_disk
require_installed "$env"

dir="$(env_dir "$env")"
images_file="$dir/images.env"
previous_file="$dir/images.prev.env"
candidate_file="$dir/images.next.env"

render_images() {
  printf 'API_IMAGE=%s-api:%s\n' "$KLASSO_IMAGE_PREFIX" "$sha"
  printf 'WEB_IMAGE=%s-web:%s-%s\n' "$KLASSO_IMAGE_PREFIX" "$env" "$sha"
  printf 'TOOLS_IMAGE=%s-tools:%s\n' "$KLASSO_IMAGE_PREFIX" "$sha"
  # Read by the applications to label what they report to Sentry.
  printf 'KLASSO_RELEASE=%s\n' "$sha"
}

# Removes Klasso images that no environment references any more (current or
# previous version). Images of other projects are never considered.
prune_images() {
  local keep image
  keep="$(cat "$KLASSO_ROOT"/*/images.env "$KLASSO_ROOT"/*/images.prev.env 2> /dev/null || true)"
  while IFS= read -r image; do
    [[ "$image" == "$KLASSO_IMAGE_PREFIX-"* ]] || continue
    [[ "$keep" == *"=$image"$'\n'* || "$keep" == *"=$image" ]] && continue
    docker image rm "$image" > /dev/null 2>&1 || log "could not remove $image"
  done < <(docker image ls --format '{{.Repository}}:{{.Tag}}')
}

# Filling the system disk would stop every project of the server.
has_enough_space() {
  local docker_root free
  docker_root="$(docker info --format '{{.DockerRootDir}}')"
  free="$(free_gb "$docker_root")"
  if [[ ! "$free" =~ ^[0-9]+$ ]]; then
    log 'could not read the free disk space: going on without this check'
    return 0
  fi
  ((free >= MIN_FREE_GB)) && return 0

  log "only $free GB free, $MIN_FREE_GB GB needed: removing the Klasso images nothing runs any more"
  prune_images
  free="$(free_gb "$docker_root")"
  ((free >= MIN_FREE_GB)) && return 0
  log "still only $free GB free"
  return 1
}

has_every_directive() { # wanted-file installed-file
  local line
  while IFS= read -r line; do
    grep -qxF -- "$line" "$2" 2> /dev/null || return 1
  done < <(grep -vE '^[[:space:]]*(#|$)' "$1")
}

# compose.yml, the scripts, the systemd units and the Caddy blocks are installed
# by an administrator. A CI able to replace them would own the whole server,
# which other projects share. The release carries its own copy so that this can
# at least say which installed ones are behind.
report_outdated_files() {
  local container shipped file installed
  local -a outdated=()

  container="$(docker create "$KLASSO_IMAGE_PREFIX-api:$sha" 2> /dev/null)" || return 0
  shipped="$(mktemp -d)"
  if docker cp "$container:/repo/deploy/." "$shipped" > /dev/null 2>&1; then
    while IFS= read -r file; do
      case "$file" in
        compose.yml) installed="$dir/compose.yml" ;;
        bin/*) installed="$BIN_DIR/${file#bin/}" ;;
        systemd/*) installed="$SYSTEMD_DIR/${file#systemd/}" ;;
        caddy/*)
          has_every_directive "$shipped/$file" "$CADDYFILE" || outdated+=("$file")
          continue
          ;;
        *) continue ;;
      esac
      cmp -s "$shipped/$file" "$installed" || outdated+=("$file")
    done < <(find "$shipped" -type f -printf '%P\n' | sort)
  fi
  docker rm "$container" > /dev/null 2>&1 || true
  rm -rf "$shipped"

  ((${#outdated[@]} > 0)) || return 0
  # GitHub shows a line in this form at the top of the workflow run.
  printf '::warning title=Klasso server files are out of date::Install them as described in docs/deploy/vps.md: %s\n' "${outdated[*]}"
}

# In a container of its own, while the current version keeps serving. The disk is
# slow when a file is read for the first time: an API that started on such files
# once kept its visitors waiting for 37 seconds. Here they reach the memory first,
# and a version that cannot start for want of a setting goes no further.
load_api() {
  local details
  details="$(new_log "$env" load "${sha:0:7}")"
  if KLASSO_IMAGES_FILE="$candidate_file" compose "$env" run --rm -T --no-deps api \
    node -e "$LOAD_API" > "$details" 2>&1; then
    rm -f "$details"
    return 0
  fi
  log "the new API does not load. Details, on the server only: $details"
  return 1
}

# From the new image, in a container of its own, while the current version keeps
# serving: a migration that fails must not take the site down.
#
# Its output stays on the server. When existing data stops a migration, PostgreSQL
# quotes the row, and the CI shows what this script prints in a public log.
migrate_database() {
  local details name
  details="$(new_log "$env" migration "${sha:0:7}")"
  if KLASSO_IMAGES_FILE="$candidate_file" compose "$env" run --rm -T api \
    node_modules/.bin/prisma migrate deploy > "$details" 2>&1; then
    while IFS= read -r name; do
      log "applied the migration $name"
    done < <(sed -nE 's/^Applying migration `([A-Za-z0-9_-]+)`.*/\1/p' "$details")
    rm -f "$details"
    return 0
  fi
  name="$(sed -nE 's/^Migration name: ([A-Za-z0-9_-]+)$/\1/p; s/^The `([A-Za-z0-9_-]+)` migration started .*/\1/p' "$details" | head -n 1)"
  log "failed migration: ${name:-unknown}. Details, on the server only: $details"
  return 1
}

# The API, then the site once the API answers. Replaced together, neither starts
# again until both have stopped, and visitors wait twice as long.
replace_containers() {
  compose "$env" up -d --wait api && compose "$env" up -d --remove-orphans
}

probe() { # url
  local attempt
  for ((attempt = 1; attempt <= PROBE_ATTEMPTS; attempt++)); do
    if curl --fail --silent --show-error --output /dev/null --max-time "$PROBE_TIMEOUT_SECONDS" "$1"; then
      return 0
    fi
    sleep "$PROBE_DELAY_SECONDS"
  done
  log "probe failed after $PROBE_ATTEMPTS attempts: $1"
  return 1
}

is_healthy() {
  local web_port api_port
  web_port="$(read_setting "$dir/stack.env" WEB_HOST_PORT)"
  api_port="$(read_setting "$dir/stack.env" API_HOST_PORT)"
  probe "http://127.0.0.1:$api_port$API_PROBE_PATH" && probe "http://127.0.0.1:$web_port$WEB_PROBE_PATH"
}

# A deployment must reach its end, or its rollback, even if the CI loses its
# connection half-way.
if ! is_detached; then
  run_detached "$(new_log "$env" deploy "${sha:0:7}")" "$BIN_DIR/deploy.sh" "$env" "$sha"
fi

lock_environment "$env"
trap 'rm -f "$candidate_file"' EXIT

# 1. Fetch the candidate version without touching the description of what is
#    running: if the images cannot be pulled, nothing has changed. PostgreSQL is
#    left out: its version is pinned and changes only with compose.yml.
log "deploying $sha on $env"
if ! has_enough_space; then
  log "not enough disk space to install $sha: nothing was changed on $env"
  exit "$EXIT_NO_SPACE"
fi
render_images > "$candidate_file"
if ! KLASSO_IMAGES_FILE="$candidate_file" compose "$env" pull api web; then
  log "could not pull the images of $sha: nothing was changed on $env"
  exit "$EXIT_PULL_FAILED"
fi
report_outdated_files

# 2. Load it once beside the version that is running.
if ! load_api; then
  log "$sha cannot run: nothing was changed on $env"
  exit "$EXIT_DOES_NOT_LOAD"
fi

# 3. Bring the database to the schema the new version needs.
if ! migrate_database; then
  if [[ -f "$images_file" ]]; then
    log "the database migration of $sha failed: the previous version is still running on $env"
  else
    log "the database migration of $sha failed on a first deployment: stopping the stack"
    KLASSO_IMAGES_FILE="$candidate_file" compose "$env" down || log "could not stop the stack on $env"
  fi
  exit "$EXIT_MIGRATION_FAILED"
fi

# 4. Make it the current version, remembering the one it replaces.
had_previous='no'
if [[ -f "$images_file" ]]; then
  had_previous='yes'
  # Re-deploying the running version must not overwrite the real previous one.
  if [[ "$(cat "$images_file")" != "$(cat "$candidate_file")" ]]; then
    cp "$images_file" "$previous_file"
  fi
fi
mv "$candidate_file" "$images_file"

# 5. Start it. A stack that does not start is treated like failed probes.
if replace_containers && is_healthy; then
  log "deployed $sha on $env"
  prune_images
  exit 0
fi

if [[ "$had_previous" == 'yes' && -f "$previous_file" ]]; then
  log "restoring the previous version on $env"
  cp "$previous_file" "$images_file"
  replace_containers || log "the previous version did not start either: manual action needed on $env"
  exit "$EXIT_ROLLED_BACK"
fi

log "no previous version to restore on $env: stopping the stack"
compose "$env" down || log "could not stop the stack on $env"
rm -f "$images_file"
exit "$EXIT_STOPPED"
