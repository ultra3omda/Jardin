# shellcheck shell=bash
# shellcheck disable=SC2034  # shared by the test files that run.sh sources
# Assertions, sandbox and fixtures shared by the tests of deploy/bin.
# Sourced by run.sh, which sets TESTS_DIR and BIN_DIR.

SHA_A='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
SHA_B='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
IMAGE_PREFIX='ghcr.io/ultra3omda/klasso'

passed=0
failed=0
SANDBOX=''

ok() {
  passed=$((passed + 1))
  printf '  ok   %s\n' "$1"
}

ko() {
  failed=$((failed + 1))
  printf '  FAIL %s\n       %s\n' "$1" "$2"
}

assert_eq() { # name expected actual
  if [[ "$2" == "$3" ]]; then ok "$1"; else ko "$1" "expected [$2], got [$3]"; fi
}

assert_contains() { # name haystack needle
  if [[ "$2" == *"$3"* ]]; then ok "$1"; else ko "$1" "[$3] not found in [$2]"; fi
}

assert_not_contains() { # name haystack needle
  if [[ "$2" != *"$3"* ]]; then ok "$1"; else ko "$1" "[$3] unexpectedly found"; fi
}

# --- sandbox -----------------------------------------------------------------

new_sandbox() {
  SANDBOX="$(mktemp -d)"
  export KLASSO_ROOT="$SANDBOX/klasso"
  export STUB_LOG="$SANDBOX/stub.log"
  export STUB_PROBE='ok'
  export STUB_IMAGES=''
  unset STUB_FAIL_PULL STUB_FAIL_UP_COUNT STUB_FAIL_LOAD STUB_FAIL_MIGRATE
  unset STUB_RELEASE_FILES STUB_FREE_GB STUB_FREE_GB_AFTER_PRUNE STUB_DUMP STUB_FAIL_RESTORE
  unset STUB_COUNT STUB_LOCK_FILE STUB_DOWN STUB_EXPIRING STUB_MUTE STUB_HANG_UP STUB_FAIL_STOP
  export KLASSO_PROBE_ATTEMPTS=2
  export KLASSO_PROBE_DELAY=0
  export KLASSO_LOCK_WAIT=0
  export KLASSO_START_DELAY=0
  : > "$STUB_LOG"
  mkdir -p "$KLASSO_ROOT"
}

mount_disk() { : > "$KLASSO_ROOT/.klasso-disk"; }

install_env() { # env
  local dir="$KLASSO_ROOT/$1"
  mkdir -p "$dir/backups" "$dir/mobile/releases"
  : > "$dir/compose.yml"
  printf 'KLASSO_ENV=%s\nWEB_HOST_PORT=3400\nAPI_HOST_PORT=4200\nPOSTGRES_USER=klasso\nPOSTGRES_DB=klasso\n' "$1" > "$dir/stack.env"
  : > "$dir/app.env"
}

write_images() { # env sha
  printf 'API_IMAGE=%s-api:%s\nWEB_IMAGE=%s-web:%s-%s\nTOOLS_IMAGE=%s-tools:%s\n' \
    "$IMAGE_PREFIX" "$2" "$IMAGE_PREFIX" "$1" "$2" "$IMAGE_PREFIX" "$2" > "$KLASSO_ROOT/$1/images.env"
}

cleanup_sandbox() { [[ -n "$SANDBOX" ]] && rm -rf "$SANDBOX"; }

with_stubs() { PATH="$TESTS_DIR/stubs:$PATH" "$@"; }

# A copy of deploy/bin whose three workers are replaced by recorders, so the
# dispatcher's routing can be observed without running a real deployment.
make_dispatcher_fixture() {
  local dir="$SANDBOX/bin"
  mkdir -p "$dir"
  cp "$BIN_DIR/klasso-ci" "$BIN_DIR/lib.sh" "$dir/"
  local worker
  for worker in deploy.sh mobile.sh maintenance.sh; do
    printf '#!/usr/bin/env bash\nprintf "%%s %%s\\n" "%s" "$*" >> "%s/called.log"\n' "$worker" "$SANDBOX" > "$dir/$worker"
    chmod +x "$dir/$worker"
  done
  chmod +x "$dir/klasso-ci"
  : > "$SANDBOX/called.log"
}

dispatch() { # ssh-original-command -> sets DISPATCH_CODE, DISPATCH_CALLS
  SSH_ORIGINAL_COMMAND="$1" bash "$SANDBOX/bin/klasso-ci" < /dev/null > /dev/null 2>&1
  DISPATCH_CODE=$?
  DISPATCH_CALLS="$(cat "$SANDBOX/called.log")"
  : > "$SANDBOX/called.log"
}

# Whether the other accounts of the server can read a file.
is_private() { # file
  [[ "$(stat -c '%a' "$1" 2> /dev/null)" == *00 ]] && echo private || echo readable
}

# Waits, 10 seconds at most, for a process that no longer has a parent here.
wait_for_text() { # file pattern
  local waited=0
  until grep -q -- "$2" "$1" 2> /dev/null || ((waited >= 100)); do
    sleep 0.1
    waited=$((waited + 1))
  done
}

# Line number of the first call matching a pattern, 0 when there is none: lets
# a test check the order of the operations.
call_position() { # pattern
  grep -n -m 1 -- "$1" "$STUB_LOG" | cut -d ':' -f 1 | grep . || echo 0
}
