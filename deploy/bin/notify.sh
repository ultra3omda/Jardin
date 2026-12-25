#!/usr/bin/env bash
# Sends an e-mail to the person who looks after the server.
#
#   notify.sh <subject> [unit]     text on standard input, or, when a systemd
#                                  unit is named, the end of its journal
#
# Settings: $KLASSO_ROOT/monitoring.env. Without an address there, this does
# nothing and succeeds, so that the units that call it can always be installed.
# Goes through Resend, with the key production already uses.
set -euo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/bin/lib.sh
. "$BIN_DIR/lib.sh"

readonly RESEND_URL='https://api.resend.com/emails'
readonly SEND_TIMEOUT_SECONDS=20
readonly JOURNAL_LINES=30
readonly DEFAULT_FROM='Klasso <noreply@klasso.tn>'

subject="${1:-}"
unit="${2:-}"
[[ -n "$subject" ]] || die "$EXIT_USAGE" 'usage: notify.sh <subject> [unit]'

settings="$KLASSO_ROOT/monitoring.env"
recipient=''
if [[ -f "$settings" ]]; then
  recipient="$(read_setting "$settings" ALERT_EMAIL_TO || true)"
fi
if [[ -z "$recipient" ]]; then
  log "nobody to notify (no ALERT_EMAIL_TO in $settings): $subject"
  exit 0
fi

# Text as a JSON string: control characters other than tabs and line ends are
# dropped, the rest is escaped.
json_string() { # text
  local text
  text="$(printf '%s' "$1" | tr -d '\000-\010\013-\037\177')"
  text="${text//\\/\\\\}"
  text="${text//\"/\\\"}"
  text="${text//$'\t'/\\t}"
  text="${text//$'\n'/\\n}"
  printf '"%s"' "$text"
}

if [[ -n "$unit" ]]; then
  text="$(journalctl --unit "$unit" --lines "$JOURNAL_LINES" --no-pager --output short-iso 2>&1 || true)"
else
  text="$(cat)"
fi
sender="$(read_setting "$settings" ALERT_EMAIL_FROM || true)"
api_key="$(read_setting "$(env_dir prod)/app.env" RESEND_API_KEY || true)"
[[ -n "$api_key" ]] || die 1 "cannot notify: no RESEND_API_KEY in the production settings"

message="$(mktemp)"
trap 'rm -f "$message"' EXIT
printf '{"from":%s,"to":[%s],"subject":%s,"text":%s}\n' \
  "$(json_string "${sender:-$DEFAULT_FROM}")" "$(json_string "$recipient")" \
  "$(json_string "$subject")" "$(json_string "$text")" > "$message"

# The key goes through standard input: a command line is visible to every
# account of the server.
printf 'header = "Authorization: Bearer %s"\n' "$api_key" | curl \
  --config - --fail --silent --show-error --output /dev/null \
  --max-time "$SEND_TIMEOUT_SECONDS" \
  --header 'Content-Type: application/json' \
  --data "@$message" "$RESEND_URL" \
  || die 1 "could not notify $recipient: $subject"
log "notified: $subject"
