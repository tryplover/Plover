#!/usr/bin/env bash
# The definition of "checks pass": CI, the cloud Stop hook and people all run this file.
# COVERAGE=1 adds the coverage gate. E2E is separate (.claude/skills/verify).
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

if [ ! -d extension/node_modules ] || [ pnpm-lock.yaml -nt node_modules/.modules.yaml ]; then
  pnpm install --frozen-lockfile || { echo "FAILED: install"; exit 1; }
fi
if [ ! -f extension/.wxt/tsconfig.json ]; then
  pnpm --filter ./extension exec wxt prepare || { echo "FAILED: wxt prepare"; exit 1; }
fi

logs="$(mktemp -d)"
trap 'rm -rf "$logs"' EXIT
names=()
pids=()

start() {
  local name="$1"
  shift
  "$@" >"$logs/$name" 2>&1 &
  names+=("$name")
  pids+=("$!")
}

tests=test
[ "${COVERAGE:-}" = "1" ] && tests=test:coverage

start typecheck pnpm typecheck
start lint pnpm lint
start code-rules node scripts/check-code-rules.mjs
start code-rules-tests node --test scripts/check-code-rules.test.mjs
start "$tests" pnpm run "$tests"

failed=()
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then
    echo "ok      ${names[$i]}"
  else
    echo "FAILED  ${names[$i]}"
    failed+=("${names[$i]}")
  fi
done

[ "${#failed[@]}" -eq 0 ] && { echo "All checks passed."; exit 0; }

for name in "${failed[@]}"; do
  echo
  echo "=== $name (last 80 lines)"
  tail -n 80 "$logs/$name"
done
echo
echo "FAILED: ${failed[*]}"
exit 1
