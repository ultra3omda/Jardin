#!/usr/bin/env bash
# Shared helpers for the Klasso server-side scripts. Sourced, never executed.
#
# Every argument that reaches these scripts ultimately comes from a CI job over
# SSH, so each one is validated against a closed pattern before any use, and
# nothing is ever passed to `eval` or to a shell as text.
# shellcheck shell=bash
# shellcheck disable=SC2034  # constants are consumed by the scripts that source this file

# Byte-wise matching: in some locales [a-z] also matches uppercase or accented
# letters, which would loosen every pattern below.
export LC_ALL=C

# Root of the Klasso data disk. Overridable for tests only: sshd does not pass
# client-chosen environment variables to a forced command.
KLASSO_ROOT="${KLASSO_ROOT:-/mnt/klasso}"
KLASSO_IMAGE_PREFIX="${KLASSO_IMAGE_PREFIX:-ghcr.io/ultra3omda/klasso}"

readonly EXIT_USAGE=64
readonly EXIT_FORBIDDEN=65
readonly EXIT_NOT_INSTALLED=66
readonly EXIT_NO_DISK=70
readonly EXIT_BUSY=75

# A dump takes seconds, a deployment a minute or two.
readonly LOCK_WAIT_SECONDS="${KLASSO_LOCK_WAIT:-300}"

readonly LOGS_TO_KEEP=20
readonly LOG_POLL_SECONDS=0.2

# Created once when the data disk is mounted. Its absence means the mount point
# is an empty directory on the system disk: nothing may be written there.
readonly DISK_SENTINEL='.klasso-disk'

log() {
  printf 'klasso: %s\n' "$*" >&2
}

die() { # exit-code message...
  local code="$1"
  shift
  log "$*"
  exit "$code"
}

require_env() {
  case "${1:-}" in
    prod | preprod) ;;
    *) die "$EXIT_USAGE" 'unknown environment (expected prod or preprod)' ;;
  esac
}

require_sha() {
  [[ "${1:-}" =~ ^[0-9a-f]{40}$ ]] || die "$EXIT_USAGE" 'invalid commit sha (expected 40 lowercase hex characters)'
}

require_task() {
  case "${1:-}" in
    seed-demo | reset-demo-tenants | reset-and-seed-demo | reset-super-admin | purge-demo-fixtures | purge-old-sessions | check-storage | set-tenant-admin | import-educakids | backfill-student-links) ;;
    *) die "$EXIT_USAGE" 'unknown maintenance task' ;;
  esac
}

# Wiping the database is only ever allowed on the preprod environment.
require_task_allowed() { # env task
  if [[ "$1" == 'prod' && "$2" == 'reset-and-seed-demo' ]]; then
    die "$EXIT_FORBIDDEN" 'reset-and-seed-demo is forbidden on prod'
  fi
}

require_disk() {
  [[ -f "$KLASSO_ROOT/$DISK_SENTINEL" ]] \
    || die "$EXIT_NO_DISK" "data disk is not mounted (missing $KLASSO_ROOT/$DISK_SENTINEL)"
}

env_dir() { # env
  printf '%s/%s\n' "$KLASSO_ROOT" "$1"
}

require_installed() { # env
  local dir file
  dir="$(env_dir "$1")"
  for file in compose.yml stack.env app.env; do
    [[ -f "$dir/$file" ]] || die "$EXIT_NOT_INSTALLED" "environment $1 is not installed (missing $file)"
  done
}

require_deployed() { # env
  [[ -f "$(env_dir "$1")/images.env" ]] || die "$EXIT_NOT_INSTALLED" "nothing is deployed on $1 yet"
}

# Prints the value of KEY in a KEY=value file. The file is read as data: it is
# never sourced, so its content cannot run anything.
read_setting() { # file key
  local line
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == "$2="* ]]; then
      printf '%s\n' "${line#*=}"
      return 0
    fi
  done < "$1"
  return 1
}

# Extracts an UNTRUSTED gzip tar archive into an existing empty directory.
# The archive is inspected first and refused (exit 65) unless it holds only
# regular files and directories that stay under its own root.
extract_untrusted_archive() { # archive destination
  local archive="$1" destination="$2" listing entry member

  listing="$(tar -tvzf "$archive" 2> /dev/null)" || die "$EXIT_FORBIDDEN" 'not a valid gzip tar archive'
  while IFS= read -r entry; do
    [[ -z "$entry" ]] && continue
    case "${entry:0:1}" in
      - | d) ;;
      *) die "$EXIT_FORBIDDEN" 'archive contains a link or a special file' ;;
    esac
  done <<< "$listing"

  while IFS= read -r member; do
    case "/$member/" in
      //* | */../*) die "$EXIT_FORBIDDEN" 'archive contains a path outside its root' ;;
    esac
  done < <(tar -tzf "$archive")

  tar -xzf "$archive" -C "$destination" --no-same-owner --no-same-permissions \
    || die "$EXIT_FORBIDDEN" 'archive could not be extracted'
}

# Creates a log of one environment, prints its path, and removes the oldest ones
# of the same kind. Only the deployment account can read it: what a command says
# may quote people's data.
new_log() { # env kind [label]
  local dir name stale
  dir="$(env_dir "$1")/logs"
  name="$2-$(date -u +%Y%m%dT%H%M%SZ)${3:+-$3}.log"
  mkdir -p "$dir"
  (umask 077 && : > "$dir/$name")
  while IFS= read -r stale; do
    rm -f "$dir/$stale"
  done < <(find "$dir" -maxdepth 1 -type f -name "$2-*.log" -printf '%f\n' | sort -r | tail -n "+$((LOGS_TO_KEEP + 1))")
  printf '%s\n' "$dir/$name"
}

# Whether this process was started by run_detached.
is_detached() {
  [[ "${KLASSO_DETACHED:-}" == '1' ]] || ! command -v setsid > /dev/null 2>&1
}

# Runs a script again in a session of its own, writing to a log, and follows that
# log. An operation that must reach its end, or its rollback, does so even if the
# connection that started it drops half-way: only the process that follows dies.
run_detached() { # log script args...
  local log_file="$1" worker code=0
  shift
  KLASSO_DETACHED=1 setsid bash "$@" > "$log_file" 2>&1 < /dev/null &
  worker=$!
  tail --pid="$worker" --sleep-interval="$LOG_POLL_SECONDS" -n +1 -f "$log_file" || true
  wait "$worker" || code=$?
  exit "$code"
}

# Takes an exclusive lock for one environment, held until the script exits or
# calls unlock_environment, so that deployments, dumps and restorations of the
# same environment never interleave. Waits for the operation in progress.
lock_environment() { # env
  command -v flock > /dev/null 2>&1 || return 0
  exec 9> "$(env_dir "$1")/.lock"
  flock --wait "$LOCK_WAIT_SECONDS" 9 || die "$EXIT_BUSY" "another operation is running on $1"
}

unlock_environment() {
  command -v flock > /dev/null 2>&1 || return 0
  exec 9>&-
}

# Free space of the disk that holds a path, in whole gigabytes.
free_gb() { # path
  df --block-size=1G --output=avail "$1" 2> /dev/null | tail -n 1 | tr -d ' '
}

# Runs `docker compose` for one environment with its project name and files.
# KLASSO_IMAGES_FILE overrides which image set is used (deploy.sh pulls a
# candidate version before making it the current one).
compose() { # env args...
  local env="$1" dir
  shift
  dir="$(env_dir "$env")"
  # Run from the environment's directory: compose stats its working directory
  # and fails when the caller's one is not readable by the deploy user.
  (
    cd "$dir" || die "$EXIT_NOT_INSTALLED" "cannot enter $dir"
    docker compose \
      --project-name "klasso-$env" \
      --project-directory "$dir" \
      --file "$dir/compose.yml" \
      --env-file "$dir/stack.env" \
      --env-file "${KLASSO_IMAGES_FILE:-$dir/images.env}" \
      "$@"
  )
}
