#!/usr/bin/env bash
# Installs a mobile-web bundle (static `expo export` output) for one commit and
# switches the `courant` link served by Caddy to it.
#
#   mobile.sh <env> <sha>   < bundle.tar.gz
#
# The archive is untrusted input: it is inspected before anything is extracted,
# and refused (exit 65) if it holds anything but plain files and directories
# under its own root.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly MAX_ARCHIVE_BYTES=$((200 * 1024 * 1024))
readonly RELEASES_TO_KEEP=3

env="${1:-}"
sha="${2:-}"
require_env "$env"
require_sha "$sha"
require_disk
require_installed "$env"

mobile_dir="$(env_dir "$env")/mobile"
releases_dir="$mobile_dir/releases"
mkdir -p "$releases_dir"

work_dir="$(mktemp -d "$mobile_dir/.incoming.XXXXXX")"
trap 'rm -rf "$work_dir"' EXIT
archive="$work_dir/bundle.tar.gz"

head -c "$MAX_ARCHIVE_BYTES" > "$archive"
if [[ -n "$(head -c 1 | tr -d '\0' || true)" ]]; then
  die "$EXIT_FORBIDDEN" 'bundle is larger than the allowed size'
fi

# 1. Only regular files and directories (no links, devices or FIFOs).
listing="$(tar -tvzf "$archive" 2> /dev/null)" || die "$EXIT_FORBIDDEN" 'bundle is not a valid gzip tar archive'
while IFS= read -r entry; do
  [[ -z "$entry" ]] && continue
  case "${entry:0:1}" in
    - | d) ;;
    *) die "$EXIT_FORBIDDEN" 'bundle contains a link or a special file' ;;
  esac
done <<< "$listing"

# 2. Every member stays inside the extraction directory.
while IFS= read -r member; do
  case "/$member/" in
    //* | */../*) die "$EXIT_FORBIDDEN" 'bundle contains a path outside its root' ;;
  esac
done < <(tar -tzf "$archive")

mkdir "$work_dir/tree"
tar -xzf "$archive" -C "$work_dir/tree" --no-same-owner --no-same-permissions

[[ -f "$work_dir/tree/index.html" ]] || die "$EXIT_FORBIDDEN" 'bundle has no index.html at its root'

chmod -R u=rwX,go=rX "$work_dir/tree"
rm -rf "${releases_dir:?}/$sha"
mv "$work_dir/tree" "$releases_dir/$sha"

# Atomic switch: build the new link beside the old one, then rename over it.
ln -sfn "releases/$sha" "$mobile_dir/courant.new"
mv -Tf "$mobile_dir/courant.new" "$mobile_dir/courant"
log "mobile web $sha is live on $env"

# Keep the newest releases only; the one just installed is always the newest.
stale_index=0
while IFS= read -r release; do
  stale_index=$((stale_index + 1))
  ((stale_index > RELEASES_TO_KEEP)) || continue
  rm -rf "${releases_dir:?}/$release"
done < <(find "$releases_dir" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' | sort -rn | cut -d ' ' -f 2-)
