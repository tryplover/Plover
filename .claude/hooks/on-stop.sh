#!/usr/bin/env bash
# Cloud sessions only: Claude can't finish while its changes fail scripts/check.sh.
# Exit 2 sends the output back to Claude. After three failures in a row it lets go; CI still gates the PR.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

checked=(extension scripts package.json pnpm-lock.yaml pnpm-workspace.yaml)
base="$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD)"
untracked="$(git ls-files --others --exclude-standard -- "${checked[@]}")"
if git diff --quiet "$base" -- "${checked[@]}" && [ -z "$untracked" ]; then
  exit 0
fi

state="$(git rev-parse --absolute-git-dir)/plover-stop-hook"
mkdir -p "$state"
fingerprint="$(
  {
    git diff --binary "$base" -- "${checked[@]}"
    git ls-files -z --others --exclude-standard -- "${checked[@]}" | xargs -0 -r sha256sum
  } | sha256sum
)"
[ "$(cat "$state/passed" 2>/dev/null)" = "$fingerprint" ] && exit 0

if output="$(bash scripts/check.sh 2>&1)"; then
  echo "$fingerprint" >"$state/passed"
  rm -f "$state/failures"
  exit 0
fi

failures=$(($(cat "$state/failures" 2>/dev/null || echo 0) + 1))
if [ "$failures" -ge 3 ]; then
  rm -f "$state/failures"
  echo '{"systemMessage": "scripts/check.sh still fails after three tries. Do not merge until it passes."}'
  exit 0
fi
echo "$failures" >"$state/failures"
echo "scripts/check.sh failed"
printf '%s\n' "$output" "Fix the cause; do not skip or weaken a check." >&2
exit 2
