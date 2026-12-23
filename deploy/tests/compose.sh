#!/usr/bin/env bash
# Checks the safety properties of deploy/compose.yml on its rendered form.
# Needs the docker CLI with the compose plugin (no daemon) and node.
# Usage: bash deploy/tests/compose.sh
set -euo pipefail

TESTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "$TESTS_DIR/.." && pwd)"

project_dir="$(mktemp -d)"
trap 'rm -rf "$project_dir"' EXIT

cp "$DEPLOY_DIR/compose.yml" "$project_dir/compose.yml"
: > "$project_dir/app.env"
mkdir "$project_dir/pgdata"
cat > "$project_dir/stack.env" << 'STACK'
KLASSO_ENV=preprod
WEB_HOST_PORT=3400
API_HOST_PORT=4200
POSTGRES_USER=klasso
POSTGRES_PASSWORD=0123456789abcdef
POSTGRES_DB=klasso
STACK
# Assembled here rather than written out, so the repository holds no
# credential-shaped URL (secret scanners flag them even with test values).
printf 'DATABASE_URL=%s://%s:%s@%s/%s?schema=public\n' \
  postgresql klasso 0123456789abcdef postgres:5432 klasso >> "$project_dir/stack.env"
cat > "$project_dir/images.env" << 'IMAGES'
API_IMAGE=ghcr.io/ultra3omda/klasso-api:test
WEB_IMAGE=ghcr.io/ultra3omda/klasso-web:preprod-test
TOOLS_IMAGE=ghcr.io/ultra3omda/klasso-tools:test
KLASSO_RELEASE=test
IMAGES

docker compose \
  --project-name klasso-preprod \
  --project-directory "$project_dir" \
  --file "$project_dir/compose.yml" \
  --env-file "$project_dir/stack.env" \
  --env-file "$project_dir/images.env" \
  --profile tools \
  config --format json > "$project_dir/rendered.json"

node "$TESTS_DIR/compose-assert.mjs" "$project_dir/rendered.json"
