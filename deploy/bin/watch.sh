#!/usr/bin/env bash
# Looks at what would stop Klasso and writes to the owner when something
# changes: an address that no longer answers, a disk filling up, a missing
# backup, a certificate that is not being renewed. Run by klasso-watch.timer.
#
#   watch.sh          by hand: sudo systemctl start klasso-watch.service
#
# It runs on the server it watches, so it cannot report the server itself being
# down: that takes an outside service, see docs/deploy/vps.md, "Surveillance".
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

# Through the public names: also checks DNS, Caddy and the certificates.
readonly ADDRESSES=(
  'https://klasso.tn/api/health'
  'https://api.klasso.tn/health'
  'https://app.klasso.tn/'
)
readonly HOSTS=(klasso.tn www.klasso.tn api.klasso.tn app.klasso.tn)
readonly ATTEMPTS="${KLASSO_WATCH_ATTEMPTS:-3}"
readonly DELAY_SECONDS="${KLASSO_WATCH_DELAY:-10}"
readonly ANSWER_TIMEOUT_SECONDS="${KLASSO_WATCH_TIMEOUT:-10}"
readonly MIN_FREE_GB="${KLASSO_WATCH_MIN_FREE_GB:-5}"
# One missed daily run, plus its random delay.
readonly MAX_BACKUP_AGE_MINUTES=$((30 * 60))
# Caddy renews a month ahead: ten days left means that it keeps failing.
readonly MIN_CERTIFICATE_SECONDS=$((10 * 24 * 3600))

answers() { # url
  local attempt
  for ((attempt = 1; attempt <= ATTEMPTS; attempt++)); do
    curl --fail --silent --output /dev/null --max-time "$ANSWER_TIMEOUT_SECONDS" "$1" && return 0
    ((attempt == ATTEMPTS)) || sleep "$DELAY_SECONDS"
  done
  return 1
}

is_certificate_lasting() { # host
  # openssl waits for ever for a server that accepts and says nothing.
  timeout "$ANSWER_TIMEOUT_SECONDS" openssl s_client -connect "$1:443" -servername "$1" < /dev/null 2> /dev/null \
    | openssl x509 -noout -checkend "$MIN_CERTIFICATE_SECONDS" > /dev/null 2>&1
}

check_disk() { # path description
  local free
  free="$(free_gb "$1")"
  if [[ "$free" =~ ^[0-9]+$ ]] && ((free < MIN_FREE_GB)); then
    printf -- '- %s : moins de %s Go libres\n' "$2" "$MIN_FREE_GB"
  fi
}

# One line per problem. The text of a problem never changes while it lasts:
# comparing with the previous run is how a new problem is recognised.
list_problems() {
  local address host backups
  for address in "${ADDRESSES[@]}"; do
    answers "$address" || printf -- '- %s ne répond pas\n' "$address"
  done
  for host in "${HOSTS[@]}"; do
    is_certificate_lasting "$host" || printf -- '- le certificat de %s expire dans moins de 10 jours ou est illisible\n' "$host"
  done
  check_disk "$(docker info --format '{{.DockerRootDir}}')" 'Disque système'
  check_disk "$KLASSO_ROOT" 'Disque de données de Klasso'
  backups="$(env_dir prod)/backups/daily"
  if [[ -z "$(find "$backups" -name '*.dump' -mmin "-$MAX_BACKUP_AGE_MINUTES" 2> /dev/null | head -n 1)" ]]; then
    printf -- '- aucune sauvegarde de la production depuis plus de 30 heures\n'
  fi
}

require_disk
# Made by systemd for the account of the watch (StateDirectory= of
# klasso-watch.service). The data disk belongs to root.
state_file="${STATE_DIRECTORY:-/var/lib/klasso-watch}/problems"
previous="$(cat "$state_file" 2> /dev/null || true)"
current="$(list_problems)"
[[ "$current" != "$previous" ]] || exit 0

if [[ -n "$current" ]]; then
  subject='Klasso : problème sur le serveur'
  text="$current"$'\n\nQue faire : docs/operations/troubleshooting.md'
else
  subject='Klasso : tout est rétabli'
  text="Problèmes terminés :"$'\n'"$previous"
fi
log "$subject"
printf '%s\n' "$current" >&2
# The state is recorded only once the message has left: otherwise it is sent
# again at the next run.
printf '%s\n' "$text" | "$BIN_DIR/notify.sh" "$subject"
printf '%s\n' "$current" > "$state_file"
