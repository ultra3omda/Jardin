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

mkdir "$work_dir/tree"
extract_untrusted_archive "$archive" "$work_dir/tree"

[[ -f "$work_dir/tree/index.html" ]] || die "$EXIT_FORBIDDEN" 'bundle has no index.html at its root'

chmod -R u=rwX,go=rX "$work_dir/tree"
rm -rf "${releases_dir:?}/$sha"
mv "$work_dir/tree" "$releases_dir/$sha"
# tar restored the directory's date from the archive: make this release the
# newest on disk, so pruning (by date) can never pick it.
touch "$releases_dir/$sha"

# Atomic switch: build the new link beside the old one, then rename over it.
ln -sfn "releases/$sha" "$mobile_dir/courant.new"
mv -Tf "$mobile_dir/courant.new" "$mobile_dir/courant"
log "mobile web $sha is live on $env"

# Keep the newest releases only, and never the one that is being served.
stale_index=0
while IFS= read -r release; do
  stale_index=$((stale_index + 1))
  ((stale_index > RELEASES_TO_KEEP)) || continue
  [[ "$release" == "$sha" ]] && continue
  rm -rf "${releases_dir:?}/$release"
done < <(find "$releases_dir" -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' | sort -rn | cut -d ' ' -f 2-)
