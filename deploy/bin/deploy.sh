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
#   64 / 66 / 70 / 75  bad arguments / not installed / data disk missing / busy
#
# Rolling back restores the previous images only. Database migrations applied
# by the failed version are not undone, which is why migrations must stay
# backward compatible.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly PROBE_ATTEMPTS="${KLASSO_PROBE_ATTEMPTS:-30}"
readonly PROBE_DELAY_SECONDS="${KLASSO_PROBE_DELAY:-2}"
readonly PROBE_TIMEOUT_SECONDS=5
readonly WEB_PROBE_PATH='/fr'
readonly API_PROBE_PATH='/health'
readonly EXIT_ROLLED_BACK=1
readonly EXIT_STOPPED=2
readonly EXIT_PULL_FAILED=3

env="${1:-}"
sha="${2:-}"
require_env "$env"
require_sha "$sha"
require_disk
require_installed "$env"

dir="$(env_dir "$env")"
images_file="$dir/images.env"
previous_file="$dir/images.prev.env"

render_images() {
  printf 'API_IMAGE=%s-api:%s\n' "$KLASSO_IMAGE_PREFIX" "$sha"
  printf 'WEB_IMAGE=%s-web:%s-%s\n' "$KLASSO_IMAGE_PREFIX" "$env" "$sha"
  printf 'TOOLS_IMAGE=%s-tools:%s\n' "$KLASSO_IMAGE_PREFIX" "$sha"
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

lock_environment "$env"

# 1. Fetch the candidate version without touching the description of what is
#    running: if the images cannot be pulled, nothing has changed.
candidate_file="$dir/images.next.env"
trap 'rm -f "$candidate_file"' EXIT
render_images > "$candidate_file"

log "deploying $sha on $env"
if ! KLASSO_IMAGES_FILE="$candidate_file" compose "$env" pull; then
  log "could not pull the images of $sha: nothing was changed on $env"
  exit "$EXIT_PULL_FAILED"
fi

# 2. Make it the current version, remembering the one it replaces.
had_previous='no'
if [[ -f "$images_file" ]]; then
  had_previous='yes'
  # Re-deploying the running version must not overwrite the real previous one.
  if [[ "$(cat "$images_file")" != "$(cat "$candidate_file")" ]]; then
    cp "$images_file" "$previous_file"
  fi
fi
mv "$candidate_file" "$images_file"

# 3. Start it. A stack that does not start is treated like failed probes.
if compose "$env" up -d --remove-orphans && is_healthy; then
  log "deployed $sha on $env"
  prune_images
  exit 0
fi

if [[ "$had_previous" == 'yes' && -f "$previous_file" ]]; then
  log "restoring the previous version on $env"
  cp "$previous_file" "$images_file"
  compose "$env" up -d --remove-orphans || log "the previous version did not start either: manual action needed on $env"
  exit "$EXIT_ROLLED_BACK"
fi

log "no previous version to restore on $env: stopping the stack"
compose "$env" down || log "could not stop the stack on $env"
rm -f "$images_file"
exit "$EXIT_STOPPED"
