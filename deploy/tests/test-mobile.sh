# shellcheck shell=bash
# Tests of mobile.sh. Sourced by run.sh.

make_bundle() { # dest.tgz  (valid bundle)
  local src="$SANDBOX/bundle-src"
  mkdir -p "$src/_expo/static"
  echo '<html>app</html>' > "$src/index.html"
  echo 'js' > "$src/_expo/static/app.js"
  tar -czf "$1" -C "$src" .
}

run_mobile() { # env sha archive -> sets MOBILE_CODE
  with_stubs bash "$BIN_DIR/mobile.sh" "$1" "$2" < "$3" > "$SANDBOX/mobile.out" 2>&1
  MOBILE_CODE=$?
}

test_mobile() {
  echo 'mobile.sh'

  new_sandbox
  mount_disk
  install_env preprod
  make_bundle "$SANDBOX/ok.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/ok.tgz"
  local mobile="$KLASSO_ROOT/preprod/mobile"
  assert_eq 'valid bundle exits 0' 0 "$MOBILE_CODE"
  assert_eq 'release is installed' 'yes' "$([[ -f "$mobile/releases/$SHA_A/index.html" ]] && echo yes || echo no)"
  assert_eq 'nested assets are installed' 'yes' "$([[ -f "$mobile/releases/$SHA_A/_expo/static/app.js" ]] && echo yes || echo no)"
  assert_eq '"courant" serves the new release' '<html>app</html>' "$(cat "$mobile/courant/index.html" 2> /dev/null)"
  if [[ -L "$mobile/courant" ]]; then
    assert_eq '"courant" is a relative link to the release' "releases/$SHA_A" "$(readlink "$mobile/courant")"
  fi
  assert_eq 'no temporary directory is left behind' 0 "$(find "$mobile" -maxdepth 1 -name '.incoming.*' | wc -l | tr -d ' ')"

  # The switch and the pruning rely on real symlinks (absent from Git Bash on
  # Windows, where `ln -s` copies): these cases run on Linux only.
  if [[ -L "$mobile/courant" ]]; then
    local index sha
    for index in 2 3 4 5; do
      sha="$(printf '%040d' "$index")"
      echo "<html>release $index</html>" > "$SANDBOX/bundle-src/index.html"
      tar -czf "$SANDBOX/next.tgz" -C "$SANDBOX/bundle-src" .
      run_mobile preprod "$sha" "$SANDBOX/next.tgz"
      touch -d "2026-01-0$index 00:00:00" "$mobile/releases/$sha"
    done
    assert_eq 'a later bundle replaces the live one' '<html>release 5</html>' "$(cat "$mobile/courant/index.html")"
    assert_eq '"courant" points at the latest release' "releases/$(printf '%040d' 5)" "$(readlink "$mobile/courant")"
    # An archive whose files carry an old date (tar restores mtimes) must still
    # count as the newest release once installed.
    touch -d '2020-01-01 00:00:00' "$SANDBOX/bundle-src" "$SANDBOX/bundle-src/index.html"
    tar -czf "$SANDBOX/next.tgz" -C "$SANDBOX/bundle-src" .
    run_mobile preprod "$(printf '%040d' 6)" "$SANDBOX/next.tgz"
    assert_eq 'a release built from old files is still the live one' "releases/$(printf '%040d' 6)" "$(readlink "$mobile/courant")"
    assert_eq 'the release just installed survives pruning' 'yes' "$([[ -d "$mobile/releases/$(printf '%040d' 6)" ]] && echo yes || echo no)"
    assert_eq 'only the 3 newest releases are kept' 3 "$(find "$mobile/releases" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')"
    assert_eq 'the live release survives pruning' 'yes' "$([[ -f "$mobile/courant/index.html" ]] && echo yes || echo no)"
  fi
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/evil-src"
  echo 'pwned' > "$SANDBOX/evil-src/payload"
  echo '<html>app</html>' > "$SANDBOX/evil-src/index.html"
  tar -czPf "$SANDBOX/evil.tgz" -C "$SANDBOX/evil-src" --transform 's,^payload$,../evil,' payload index.html
  run_mobile preprod "$SHA_A" "$SANDBOX/evil.tgz"
  assert_eq 'archive with a ../ member is refused' 65 "$MOBILE_CODE"
  assert_eq 'nothing is written outside the release' 0 "$(find "$KLASSO_ROOT" -name evil | wc -l | tr -d ' ')"
  assert_eq 'refused archive installs no release' 'no' "$([[ -e "$KLASSO_ROOT/preprod/mobile/releases/$SHA_A" ]] && echo yes || echo no)"
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/link-src"
  echo '<html>app</html>' > "$SANDBOX/link-src/index.html"
  if ln -s /etc/passwd "$SANDBOX/link-src/leak" 2> /dev/null && [[ -L "$SANDBOX/link-src/leak" ]]; then
    tar -czf "$SANDBOX/link.tgz" -C "$SANDBOX/link-src" .
    run_mobile preprod "$SHA_A" "$SANDBOX/link.tgz"
    assert_eq 'archive containing a symlink is refused' 65 "$MOBILE_CODE"
  fi
  cleanup_sandbox

  new_sandbox
  mount_disk
  install_env preprod
  mkdir -p "$SANDBOX/empty-src"
  echo 'not an app' > "$SANDBOX/empty-src/readme.txt"
  tar -czf "$SANDBOX/noindex.tgz" -C "$SANDBOX/empty-src" .
  run_mobile preprod "$SHA_A" "$SANDBOX/noindex.tgz"
  assert_eq 'bundle without index.html is refused' 65 "$MOBILE_CODE"
  echo 'this is not a tarball' > "$SANDBOX/garbage.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/garbage.tgz"
  assert_eq 'garbage input is refused' 65 "$MOBILE_CODE"
  cleanup_sandbox

  new_sandbox
  install_env preprod
  make_bundle "$SANDBOX/ok.tgz"
  run_mobile preprod "$SHA_A" "$SANDBOX/ok.tgz"
  assert_eq 'refuses to run without the disk sentinel (70)' 70 "$MOBILE_CODE"
  cleanup_sandbox
}
