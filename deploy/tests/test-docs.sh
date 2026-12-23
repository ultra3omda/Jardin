# shellcheck shell=bash
# The guides send people to files: each one must exist. Sourced by run.sh.
#
# Left out: roadmap, ADRs, plans and specs. They tell what was true at a date.

# Prints "<guide>: <target>" for each link or quoted path that leads nowhere.
# The Google key is quoted on purpose: it is never committed.
broken_references() { # repository root
  local root="$1" guide target
  while IFS= read -r guide; do
    # Links: [text](path#anchor). Addresses, anchors and mail links are skipped.
    while IFS= read -r target; do
      [[ -e "$(dirname "$guide")/$target" ]] || printf '%s: %s\n' "${guide#"$root"/}" "$target"
    done < <(tr -d '\r' < "$guide" | grep -oE '\]\([^)#[:space:]]+' | sed 's/^](//' | grep -vE '^[a-z]+:' || true)
    # Quoted repository paths: `deploy/bin/watch.sh`. Patterns and
    # placeholders (<env>, *, {a,b}, …) are not paths.
    while IFS= read -r target; do
      [[ -e "$root/$target" ]] || printf '%s: %s\n' "${guide#"$root"/}" "$target"
    done < <(tr -d '\r' < "$guide" | grep -oE '`(apps|deploy|docs|packages|\.github)/[^`[:space:]]+`' | tr -d '`' | grep -vE '[<>*{}…]|google-service-account' | sed -E 's/:[0-9:-]+$//' || true)
  done < <(find "$root/README.md" "$root"/docs/*.md "$root/docs/deploy" "$root/docs/operations" "$root"/apps/*/*.md \
    -name '*.md' ! -name 'roadmap.md' ! -name 'CHANGELOG.md' 2> /dev/null | sort)
}

test_docs() {
  echo 'guides'

  new_sandbox
  mkdir -p "$SANDBOX/repo/docs/deploy" "$SANDBOX/repo/deploy/bin"
  : > "$SANDBOX/repo/deploy/bin/watch.sh"
  printf '[ok](deploy/vps.md#part) [web](https://a.example/b) `deploy/bin/watch.sh` `deploy/<env>/x`\n' > "$SANDBOX/repo/docs/guide.md"
  printf '[gone](../missing.md) `deploy/bin/gone.sh`\n' > "$SANDBOX/repo/docs/deploy/vps.md"
  local found
  found="$(broken_references "$SANDBOX/repo")"
  assert_contains 'a link to a missing guide is found' "$found" 'docs/deploy/vps.md: ../missing.md'
  assert_contains 'a quoted path to a missing file is found' "$found" 'docs/deploy/vps.md: deploy/bin/gone.sh'
  assert_eq 'and nothing else' 2 "$(grep -c . <<< "$found")"
  cleanup_sandbox

  assert_eq 'every file named in the guides exists' '' "$(broken_references "$TESTS_DIR/../..")"
}
