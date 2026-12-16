#!/bin/bash
# Cloud sessions only: install the gstack skills and the pstack plugin (see CLAUDE.md "Skills").
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
skills="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"

if [ ! -x "$skills/gstack/browse/dist/browse" ] || [ ! -e "$skills/review" ]; then
  [ -d "$skills/gstack" ] || git clone -q --single-branch --depth 1 \
    https://github.com/garrytan/gstack.git "$skills/gstack"
  (cd "$skills/gstack" && ./setup --yes --no-browser --no-plan-tune-hooks -q) >&2
fi

if ! claude plugin list 2>/dev/null | grep -q 'pstack@cursor-plugins'; then
  claude plugin marketplace add cursor/plugins >&2 || true
  claude plugin install pstack@cursor-plugins >&2
fi
