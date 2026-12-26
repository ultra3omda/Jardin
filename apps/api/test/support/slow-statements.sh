#!/usr/bin/env bash
# Names what makes a test of the API wait for the database.
#
# A request of school-boundaries.e2e-spec.ts sometimes takes tens of seconds on
# the machines of GitHub, and never on ours. PostgreSQL is asked to write down
# every statement of five seconds or more, with its plan, and every wait for a
# lock. A statement that never ends is never written down: the watch looks at
# what is running every few seconds, and keeps what has been running for long.
#
# Usage: slow-statements.sh listen <container>          (before the first test)
#        slow-statements.sh watch <container> <file> &  (until the job ends)
#        slow-statements.sh report <container> <file>
set -euo pipefail

SLOW='5s'
EVERY_SECONDS=5

# A session that keeps a transaction open without working holds its locks too.
RUNNING_FOR_LONG="
  SELECT to_char(now(), 'HH24:MI:SS')
      || ' | ' || pid
      || ' | ' || state
      || ' | ' || coalesce(wait_event_type || ':' || wait_event, 'working')
      || ' | blocked by ' || pg_blocking_pids(pid)::text
      || ' | ' || round(extract(epoch FROM now() - since)) || ' s'
      || ' | ' || left(regexp_replace(query, '\\s+', ' ', 'g'), 4000)
  FROM pg_stat_activity,
       LATERAL (SELECT CASE WHEN state = 'active' THEN query_start ELSE state_change END) AS t(since)
  WHERE backend_type = 'client backend'
    AND pid <> pg_backend_pid()
    AND state <> 'idle'
    AND now() - since > interval '$SLOW'"

# How many sessions there are in each state: a pool with none left shows here.
ALL_SESSIONS="
  SELECT '         sessions: ' || string_agg(n || ' ' || state, ', ' ORDER BY state)
  FROM (SELECT state, count(*) AS n FROM pg_stat_activity
        WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()
        GROUP BY state) AS by_state"

ask() { # container, then the arguments of psql
  local container="$1"
  shift
  docker exec "$container" psql --username postgres --no-psqlrc --quiet --tuples-only --no-align "$@"
}

listen() { # container
  ask "$1" --set ON_ERROR_STOP=1 \
    --command "ALTER SYSTEM SET log_min_duration_statement = '$SLOW'" \
    --command "ALTER SYSTEM SET log_lock_waits = on" \
    --command "ALTER SYSTEM SET session_preload_libraries = 'auto_explain'" \
    --command "ALTER SYSTEM SET auto_explain.log_min_duration = '$SLOW'" \
    --command "SELECT pg_reload_conf()" >/dev/null
}

watch() { # container file
  : >"$2"
  # A watch that fails must not fail the tests: it only looks.
  local found
  while sleep "$EVERY_SECONDS"; do
    found="$(ask "$1" --command "$RUNNING_FOR_LONG" 2>&1)" || true
    [[ -n "$found" ]] || continue
    echo "$found" >>"$2"
    ask "$1" --command "$ALL_SESSIONS" >>"$2" 2>&1 || true
  done
}

# The entries of the journal of PostgreSQL that tell of a slow statement, of
# its plan or of a wait for a lock, with the lines that follow each of them.
slow_entries() { # container
  docker logs "$1" 2>&1 | awk '
    /^[0-9]{4}-[0-9]{2}-[0-9]{2} / { kept = /duration: |plan:|still waiting for|deadlock detected/ }
    kept'
}

report() { # container file
  echo "== Seen while it ran, for more than $SLOW (time | session | state | waiting for | blocked by | for | statement)"
  if [[ -s "$2" ]]; then cat "$2"; else echo 'Nothing.'; fi
  echo "== Written down by PostgreSQL: statements of more than $SLOW, their plans, waits for a lock"
  slow_entries "$1" | grep . || echo 'Nothing.'
}

"$@"
