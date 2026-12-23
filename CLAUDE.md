# Plover

Plover is a cute work buddy that ships as a Chromium extension (Manifest V3, WXT + React, in `extension/`). It is
public in the Chrome Web Store. [docs/DESIGN.md](docs/DESIGN.md) is the source of truth for scope, architecture and
how each feature works; [docs/ROADMAP.md](docs/ROADMAP.md) is what's in flight and what the owner still has to decide.

This file holds what the code can't tell you. Hard rules are also enforced by lint, CI, or `.claude/settings.json`
where that is possible.

## Done means checked

- `bash scripts/check.sh` runs what CI requires: typecheck, lint, code rules and unit tests, in parallel (about 20 s).
  In cloud sessions a Stop hook runs it when code changed.
- For anything a user can see or do, follow the `verify` skill: unit tests can pass while the feature is broken.
- Report what you ran and its result. If something failed or was skipped, say so.
- Never skip, weaken or delete a check to get green.

## Commands that surprise people

- Run from the repo root. Filter by path (`pnpm --filter ./extension ...`), because name filters match nothing here.
- Script names with a colon need `run`: `pnpm --filter ./extension run test:coverage`.
- One unit test file: `cd extension && node ./node_modules/vitest/vitest.mjs run tests/<file>`.
- The owner uses Windows PowerShell, so commands you hand them set env vars as `$env:NAME="value"; pnpm dev`.

## Architecture rules

The reasons are in DESIGN §2.3.

- The background service worker owns all state, and every mutation goes through its one command queue. Chrome can stop
  the worker at any time, so timers are `chrome.alarms` plus stored end times, never a ticking worker.
- The content script draws only the buddy, holds no state and reads nothing from the page, because it runs inside
  pages we don't trust. It may send only the commands in `CONTENT_SCRIPT_COMMANDS` (`worker/sender.ts`); add to that
  list on purpose.
- Popup, options, in-page panel and blocked page are thin views. They talk to the worker through `@/shared/messages`
  and never import `worker.ts` files or `src/worker/*` (lint enforces it).
- Secrets (Supabase session, OAuth tokens) stay in the worker and extension pages.

## Hard constraints

- Tasks and history stay on the device in `chrome.storage.local`; only settings use `chrome.storage.sync`. There is no
  Plover cloud sync.
- Outbound hosts: the project's `*.supabase.co`, `accounts.google.com` and `www.googleapis.com`. Fonts and assets are
  bundled. Nothing enforces this at runtime, so a new host is a design change (DESIGN §6).
- No browsing history, no keystroke content, no uploaded screenshots.
- No AI calls: removed 2026-12-09 for compute cost. Users write their own task steps.
- Don't invent character art. It is designed separately; build against the animation-state interface.
- Out of scope for now: Firefox and Safari, mobile, voice, multi-account, plugins, blocking outside the browser. The
  stall nudge was dropped; the focus-mode nudge stays (DESIGN §1.5).

## Working on a change

- **Design doc.** Read the DESIGN section for the feature first. If a change touches state, messages, permissions,
  hosts, surfaces, what the content script receives, or behaviour a user would notice, update that section in the same
  PR. CI fails a PR that touches load-bearing paths without it; for a pure refactor or bug fix, add the
  `no-design-change` label and say why. There are no per-feature spec files.
- **UI feedback is a standard.** When the owner comments on look, feel or clarity, generalise it into DESIGN §5.2 in the
  same PR, so it applies beyond the screen they pointed at.
- **Plan, then delegate.** For a non-trivial change, write a short plan in `docs/plans/<name>.md` (goal, constraints,
  how to verify), have subagents implement it, and review their diffs yourself. Delete the plan in the PR that finishes
  it. Make trivial edits directly.
- **Subagent models.** Sonnet at medium effort by default; Haiku for tightly specified mechanical work; Opus at high
  effort for ambiguous or subtle work, or after a Sonnet attempt failed. Say which you picked and why.
- **Subagents sharing a checkout** don't inherit your git rules. Tell them not to stash, reset, clean, restore or switch
  branches; one wiping another's files has nearly happened.
- **Stack PRs** when a change spans concerns or load-bearing modules, each green on its own. This repo uses GitHub's
  native stacks; `plover-git-safety` has the mechanics.
- **Before a PR** or a push to an open one, run the `pre-pr` skill. Reviewers follow [REVIEW.md](REVIEW.md). The owner
  merges.
- **Sensitive areas** get an adversarial review by a separate subagent that sees the diff and not your conclusions (the
  `interrogate` skill): secrets and auth, the content-script boundary, manifest permissions and hosts, blocking rules,
  plan limits.
- **Production.** The live Supabase project is "Plover Labs". Don't assume a similarly named project is live. A `vX.Y.Z`
  tag submits to the Web Store, so tag only when asked to release.

## Code quality rules

Read [docs/code-style.md](docs/code-style.md) and [docs/engineering-principles.md](docs/engineering-principles.md)
before changing code, and point subagents at them. The points that matter most:

- Fix the general case, not one site or input. Prefer deleting a special case to adding one.
- Comment only a reason the code can't show. Don't mention the current task or issue.
- Validate at boundaries (user input, stored data, Google and Supabase responses) and trust internal calls.
- Three similar lines beat a wrong helper. Add a dependency only in the change that imports it.
- Write tests first for pure logic in `features/` and `shared/`. Tests never touch the network.
- `react`, `react-dom` and `@types/react-dom` share a major version. A mismatch renders a blank page.
- Fix the code rather than disabling a lint rule. When you remove a cast that
  `scripts/code-rules-baseline.json` counts, lower it with `node scripts/check-code-rules.mjs --update-baseline`.

## Known footguns → skills

Traps are recorded by area in `.claude/skills/plover-*`, which load when their symptom comes up. When you hit a trap a
future session could avoid, first try to make it impossible (a type, a lint rule, a test). Otherwise add it to the
closest `plover-*` skill with the symptom, cause and fix, in the same change. Don't grow this file.
