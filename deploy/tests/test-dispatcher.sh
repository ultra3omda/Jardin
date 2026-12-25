# shellcheck shell=bash
# Tests of klasso-ci. Sourced by run.sh.

test_dispatcher() {
  echo 'klasso-ci'
  new_sandbox
  make_dispatcher_fixture

  dispatch "deploy preprod $SHA_A"
  assert_eq 'deploy preprod <sha> exits 0' 0 "$DISPATCH_CODE"
  assert_eq 'deploy preprod <sha> runs deploy.sh' "deploy.sh preprod $SHA_A" "$DISPATCH_CALLS"

  dispatch "mobile prod $SHA_A"
  assert_eq 'mobile prod <sha> runs mobile.sh' "mobile.sh prod $SHA_A" "$DISPATCH_CALLS"

  dispatch 'maintenance preprod seed-demo'
  assert_eq 'maintenance preprod seed-demo runs maintenance.sh' 'maintenance.sh preprod seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance prod seed-demo'
  assert_eq 'idempotent seed-demo is allowed on prod' 'maintenance.sh prod seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance preprod reset-and-seed-demo'
  assert_eq 'reset-and-seed-demo is allowed on preprod' 'maintenance.sh preprod reset-and-seed-demo' "$DISPATCH_CALLS"

  dispatch 'maintenance prod reset-and-seed-demo'
  assert_eq 'reset-and-seed-demo on prod is forbidden (65)' 65 "$DISPATCH_CODE"
  assert_eq 'reset-and-seed-demo on prod runs nothing' '' "$DISPATCH_CALLS"

  dispatch 'maintenance prod reset-demo-tenants'
  assert_eq 'the demo schools can be written again on prod' 'maintenance.sh prod reset-demo-tenants' "$DISPATCH_CALLS"

  dispatch 'maintenance prod purge-old-sessions'
  assert_eq 'the old sessions can be removed on prod' 'maintenance.sh prod purge-old-sessions' "$DISPATCH_CALLS"

  local rejected
  for rejected in \
    "deploy staging $SHA_A" \
    'deploy preprod abc123' \
    "deploy preprod ${SHA_A}0" \
    "deploy preprod ${SHA_A^^}" \
    "deploy preprod $SHA_A; rm -rf /" \
    "deploy preprod $SHA_A extra" \
    "deploy preprod \$(id)" \
    "deploy preprod $SHA_A && id" \
    'maintenance preprod drop-everything' \
    "restart preprod $SHA_A" \
    'bash' \
    '' \
    'deploy' \
    "deploy  preprod  $SHA_A"; do
    dispatch "$rejected"
    assert_eq "rejects [$rejected] with 64" 64 "$DISPATCH_CODE"
    assert_eq "runs nothing for [$rejected]" '' "$DISPATCH_CALLS"
  done

  cleanup_sandbox
}
