#!/usr/bin/env bash
# Tests of deploy/caddy/klasso.caddy with the Caddy version the server runs:
# routing, cache policy, security headers, and what a visitor gets while a
# container is being replaced.
#
#   bash deploy/tests/caddy.sh        (needs docker and curl)
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly TESTS_DIR
readonly CADDY_IMAGE='caddy:2.6.2-alpine'
readonly CONTAINER="klasso-caddy-test-$$"
readonly RUNNING_UPSTREAMS="klasso-caddy-upstreams-$$"
readonly LATE_UPSTREAM="klasso-caddy-late-$$"
readonly UPSTREAM_DELAY_SECONDS=2
readonly PORT="${KLASSO_CADDY_TEST_PORT:-18080}"
# shellcheck source=deploy/tests/helpers.sh
. "$TESTS_DIR/helpers.sh"

work="$(mktemp -d)"
cleanup() {
  docker rm -f "$LATE_UPSTREAM" "$RUNNING_UPSTREAMS" "$CONTAINER" > /dev/null 2>&1
  rm -rf "$work"
}
trap cleanup EXIT

# A mobile release: the page, one hashed script, one hashed font.
for env in preprod prod; do
  release="$work/klasso/$env/mobile/courant"
  mkdir -p "$release/_expo/static/js/web" "$release/assets/fonts"
  echo '<!DOCTYPE html><div id="root"></div>' > "$release/index.html"
  echo 'console.log("app")' > "$release/_expo/static/js/web/index-0a1b2c.js"
  echo 'font' > "$release/assets/fonts/Fraunces.d4e5f6.ttf"
done

# Same blocks, served in clear on one port: no certificate can be issued here.
{
  printf '{\n\tauto_https off\n\tadmin off\n}\n\n'
  sed -E 's#^([a-z.-]+\.tn) \{#http://\1 {#' "$TESTS_DIR/../caddy/klasso.caddy"
  # Another project of the same server, whose application is down.
  printf '\nhttp://other.example {\n\treverse_proxy 127.0.0.1:9\n}\n'
} > "$work/Caddyfile"
# Stands for every container but the production web, which starts later. Repeats
# what it is sent: it has to read all of it before it answers.
cat > "$work/upstreams" <<'UPSTREAMS'
{
	auto_https off
	admin off
}

http://:3400, http://:4200, http://:4100 {
	bind 127.0.0.1
	respond "{http.request.body}"
}
UPSTREAMS

echo 'klasso.caddy: syntax'
cp "$TESTS_DIR/../caddy/klasso.caddy" "$work/klasso.caddy"
validation="$(docker run --rm -v "$work:/work:ro" "$CADDY_IMAGE" caddy validate --adapter caddyfile --config /work/klasso.caddy 2>&1)"
assert_eq 'the version of Caddy the server runs accepts it' 0 "$?"
[[ "$validation" == *'Valid configuration'* ]] || printf '%s\n' "$validation" | tail -3
assert_eq 'it is formatted as caddy fmt does' '' \
  "$(docker run --rm -v "$work:/work:ro" "$CADDY_IMAGE" sh -c 'caddy fmt /work/klasso.caddy | diff /work/klasso.caddy -')"

docker run -d --name "$CONTAINER" -p "127.0.0.1:$PORT:80" \
  -v "$work/Caddyfile:/etc/caddy/Caddyfile:ro" -v "$work/klasso:/mnt/klasso:ro" \
  "$CADDY_IMAGE" > /dev/null
docker run -d --name "$RUNNING_UPSTREAMS" --network "container:$CONTAINER" \
  -v "$work/upstreams:/etc/caddy/Caddyfile:ro" "$CADDY_IMAGE" > /dev/null
for _ in $(seq 1 50); do
  curl --silent --fail --output /dev/null -H 'Host: preprod.klasso.tn' "http://127.0.0.1:$PORT/" && break
  sleep 0.1
done

fetch() { # host path -> status line and headers, lower-cased
  curl --silent --dump-header - --output /dev/null --max-time 20 -H "Host: $1" "http://127.0.0.1:$PORT$2" | tr -d '\r' | tr '[:upper:]' '[:lower:]'
}
header_of() { # headers name
  grep -i "^$2: " <<< "$1" | cut -d ' ' -f 2-
}
status_of() {
  head -n 1 <<< "$1" | cut -d ' ' -f 2
}

echo 'klasso.caddy: mobile web'
page="$(fetch app.klasso.tn /)"
assert_eq 'serves the app' 200 "$(status_of "$page")"
assert_eq 'the page is checked at every visit' 'no-cache' "$(header_of "$page" cache-control)"
assert_contains 'the page is HTML' "$(header_of "$page" content-type)" 'text/html'
route="$(fetch app.klasso.tn /eleves/123)"
assert_eq 'a client-side route serves the app' 200 "$(status_of "$route")"
assert_eq 'and is checked at every visit too' 'no-cache' "$(header_of "$route" cache-control)"
script="$(fetch app.klasso.tn /_expo/static/js/web/index-0a1b2c.js)"
assert_eq 'serves a hashed script' 200 "$(status_of "$script")"
assert_eq 'a hashed script is kept for a year' 'public, max-age=31536000, immutable' "$(header_of "$script" cache-control)"
font="$(fetch app.klasso.tn /assets/fonts/Fraunces.d4e5f6.ttf)"
assert_eq 'a hashed asset is kept for a year' 'public, max-age=31536000, immutable' "$(header_of "$font" cache-control)"
for missing in /_expo/static/js/web/index-old.js /assets/fonts/gone.ttf; do
  answer="$(fetch app.klasso.tn "$missing")"
  assert_eq "a missing file is a 404, not the app: $missing" 404 "$(status_of "$answer")"
  assert_eq "and that answer is not kept: $missing" 'no-store' "$(header_of "$answer" cache-control)"
  assert_not_contains "nor is it HTML: $missing" "$(header_of "$answer" content-type)" 'text/html'
done

echo 'klasso.caddy: security headers of the mobile web'
for host in app.klasso.tn app-preprod.klasso.tn; do
  answer="$(fetch "$host" /)"
  policy="$(header_of "$answer" content-security-policy)"
  assert_contains "$host: only its own scripts run" "$policy" "script-src 'self';"
  assert_not_contains "$host: no inline script" "$(grep -o "script-src [^;]*" <<< "$policy")" 'unsafe'
  assert_contains "$host: logos hosted by the site are shown" "$(grep -o "img-src [^;]*" <<< "$policy")" 'https://klasso.tn '
  assert_contains "$host: cannot be framed by another site" "$policy" "frame-ancestors 'self'"
  assert_contains "$host: HTTPS is remembered" "$(header_of "$answer" strict-transport-security)" 'max-age=31536000'
  assert_eq "$host: no address leaks to other sites" 'strict-origin-when-cross-origin' "$(header_of "$answer" referrer-policy)"
  assert_contains "$host: gives up the location" "$(header_of "$answer" permissions-policy)" 'geolocation=()'
  assert_eq "$host: types are not guessed" 'nosniff' "$(header_of "$answer" x-content-type-options)"
done
assert_contains 'production talks to the production API' "$(header_of "$(fetch app.klasso.tn /)" content-security-policy)" 'https://api.klasso.tn wss://api.klasso.tn'
preprod_policy="$(header_of "$(fetch app-preprod.klasso.tn /)" content-security-policy)"
assert_contains 'preprod talks to the preprod API' "$preprod_policy" 'https://api-preprod.klasso.tn wss://api-preprod.klasso.tn'
assert_not_contains 'preprod never talks to the production API' "$preprod_policy" 'https://api.klasso.tn'

echo 'klasso.caddy: search engines and redirections'
for host in preprod.klasso.tn api-preprod.klasso.tn app-preprod.klasso.tn; do
  assert_contains "$host stays out of search engines" "$(header_of "$(fetch "$host" /)" x-robots-tag)" 'noindex'
done
assert_eq 'the production app is not hidden' '' "$(header_of "$(fetch app.klasso.tn /)" x-robots-tag)"
www="$(fetch www.klasso.tn '/fr/tarifs?ref=a')"
assert_eq 'www redirects for good' 301 "$(status_of "$www")"
assert_eq 'www keeps the path and the query' 'https://klasso.tn/fr/tarifs?ref=a' "$(header_of "$www" location)"

echo 'klasso.caddy: what an application is sent'
send() { # megabytes, curl options... -> status and size of what came back
  head -c "${1}MB" /dev/zero | curl --silent --output /dev/null --max-time 30 --write-out '%{http_code} %{size_download}' \
    --request POST -H 'Host: api.klasso.tn' "${@:2}" "http://127.0.0.1:$PORT/api/imports/students"
}
assert_eq 'the largest file an import accepts goes through' '200 9000000' "$(send 9 --data-binary @-)"
assert_eq 'a larger one is refused as such' '413 0' "$(send 11 --data-binary @-)"
assert_not_contains 'and does not go through by hiding its size' "$(send 11 --upload-file -)" 11000000

echo 'klasso.caddy: the other projects of the server'
assert_eq 'another project that is down answers as such' 502 "$(status_of "$(fetch other.example /)")"
assert_contains 'and its errors are still logged' \
  "$(docker logs "$CONTAINER" 2>&1 | grep '"level":"error"' | grep 'other.example')" 'connection refused'
# With this version of Caddy, a buffered body that is sent again may be the body
# of somebody else: a pupil's grades or a password under another account.
assert_eq 'requests are not buffered' '' "$(grep -E '^[^#]*(buffer_requests|request_buffers)' "$TESTS_DIR/../caddy/klasso.caddy")"

echo 'klasso.caddy: a container being replaced'
(
  sleep "$UPSTREAM_DELAY_SECONDS"
  docker run -d --name "$LATE_UPSTREAM" --network "container:$CONTAINER" "$CADDY_IMAGE" \
    caddy respond --listen 127.0.0.1:3300 'from the new container' > /dev/null
) &
started="$SECONDS"
answer="$(curl --silent --max-time 25 --write-out ' %{http_code}' -H 'Host: klasso.tn' "http://127.0.0.1:$PORT/fr")"
wait
assert_eq 'a visitor waits for the new container instead of seeing an error' 'from the new container 200' "$answer"
assert_eq 'and waits no longer than needed' 'yes' "$([[ $((SECONDS - started)) -lt 15 ]] && echo yes || echo no)"

printf '%s passed, %s failed\n' "$passed" "$failed"
[[ "$failed" -eq 0 ]]
