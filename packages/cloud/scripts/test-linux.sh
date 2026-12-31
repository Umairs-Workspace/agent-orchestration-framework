#!/bin/bash
# The tests that need no machine, on Linux, where a VM runs them: `test-linux.sh [name ...]`. This working tree is mounted
# read-only. On a Mac this is also the quick way, because macOS checks every program the supervisor starts.
set -euo pipefail
repo="$(cd "$(dirname "$0")/../../.." && pwd)"
[ $# -gt 0 ] || set -- check claude claude-check claude-collect claude-follow collect exec pool push-key run save settings supervisor supervisor-keeps supervisor-secrets
exec docker run --rm --init -v "$repo:/repo:ro" -w /repo -u node "node:$(node --version | tr -d v)-bookworm" \
  bash -c 'AOF_GLOBAL_HOME="$(mktemp -d)" exec node --test --test-concurrency=2 "${@/%/.test.mjs}"' -- "${@/#/packages/cloud/test/}"
