# Plover

A cute work buddy that ships as a public Chromium extension (Manifest V3, WXT + React, in `extension/`).
[docs/DESIGN.md](docs/DESIGN.md) is the source of truth for scope and how each feature works;
[docs/ROADMAP.md](docs/ROADMAP.md) is what's in flight. This file holds only what those, the code and CI don't tell you.

## Architecture rules

Reasons are in DESIGN §2.3.

- The background worker owns all state, and every mutation goes through its one command queue. Chrome can stop the
  worker at any time, so timers are `chrome.alarms` plus stored end times.
- The content script runs inside pages we don't trust: it draws the buddy, reads nothing from the page and sends only
  `CONTENT_SCRIPT_COMMANDS`. Secrets never reach it.
- Every other surface is a thin view that talks to the worker through `@/shared/messages`.

## Hard constraints

- Tasks and history stay on the device. No browsing history, keystroke content or uploaded screenshots.
- Outbound hosts: the project's `*.supabase.co`, `accounts.google.com` and `www.googleapis.com`. Nothing enforces this at
  runtime. A new host or permission is a design change (DESIGN §6).
- No AI calls, and no invented character art. Out-of-scope work is listed in DESIGN §1.5.
- The live Supabase project is "Plover Labs"; a similarly named one is not live.
- A `vX.Y.Z` tag submits to the Web Store, so tag only when asked to release. The owner merges PRs.

## Working here

- `bash scripts/check.sh` runs what CI requires. For anything a user can see or do, also follow the `verify` skill:
  unit tests can pass while the feature is broken. Never skip or weaken a check to get green.
- Behaviour, state, message, permission or surface changes update their DESIGN section in the same PR. For a refactor or
  bug fix that CI flags, use the `no-design-change` label and say why.
- When the owner comments on look, feel or clarity, generalise it into DESIGN §5.2 so it applies to every screen.
- Run `pre-pr` before opening or updating a PR. Secrets and auth, the content-script boundary, manifest permissions,
  blocking rules and plan limits also need an adversarial review (`interrogate`).
- Tell subagents that share a checkout not to stash, reset, clean, restore or switch branches.
- Code follows [docs/code-style.md](docs/code-style.md) and
  [docs/engineering-principles.md](docs/engineering-principles.md).

## Commands that surprise people

- Run from the repo root and filter by path (`pnpm --filter ./extension ...`); name filters match nothing.
- Script names with a colon need `run`: `pnpm --filter ./extension run test:coverage`.
- One unit test file: `cd extension && node ./node_modules/vitest/vitest.mjs run tests/<file>`.
- The owner uses Windows PowerShell: commands you hand them set env vars as `$env:NAME="value"; pnpm dev`.
- `react`, `react-dom` and `@types/react-dom` share a major version; a mismatch renders a blank page.

## Known footguns → skills

Traps live in `.claude/skills/plover-*`. When you hit a new one, make it impossible (a type, lint rule or test) or add it
to the closest skill, not here.
