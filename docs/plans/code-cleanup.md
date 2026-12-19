# Plan: code audit and cleanup against the Tern rules

Status: in progress. This file is the hand-off; keep the checklist accurate. Delete it (and `code-audit/`) in the PR
that finishes the last item, moving anything worth keeping into `docs/DESIGN.md` or a `plover-*` skill.

## Context

PR 1 of this stack imported Tern's code quality rules: `docs/code-style.md`, `docs/engineering-principles.md`, the
lint warnings in `extension/eslint.config.js` and `scripts/check-code-rules.mjs`. On 2026-12-19 six read-only reviewers
audited `extension/` against them, one per area. Their full reports are in `docs/plans/code-audit/`:

| Report | Scope |
|--------|-------|
| `worker-shared.md` | `src/worker/**`, `src/shared/**`, dead exports across `src/` |
| `features-core.md` | `src/features/{timer,tasks,stats,plan,usage,stopwatch,goal,preset}` |
| `features-platform.md` | `src/features/{auth,blocking,calendar,site-access,focus,buddy}` |
| `ui.md` | `src/ui/**` |
| `entrypoints.md` | `src/entrypoints/**` |
| `tests.md` | `tests/**`, `*.config.ts` |

Baseline at the start: 657 lint warnings (547 `id-length`, 50 `max-lines-per-function`, 27 `id-denylist`, 20
`complexity`, 6 `max-params`, 4 `max-lines`, 3 nesting), 0 errors. No hard architecture rule is broken.

## Findings, ranked

Bugs and correctness risks (each needs a failing test first):

1. **Calendar disconnects on a transient failure.** `calendar/client.ts` `requestToken` returns `null` for every
   `launchWebAuthFlow` error, and `calendar/worker.ts` maps `null` to "disconnect". One offline refresh clears the
   connection. Only a refusal that needs the user (consent, signed out of Google) should disconnect.
2. **One failure skips the rest.** `worker/reconcile.ts` runs its steps in sequence with no isolation and is called
   as `void reconcile()`, so one throw skips every later step, unlogged. The listener loop in `applyTransition`
   (`timer/worker.ts`) has the same shape, and so does a throwing alarm handler (`worker/alarms.ts`).
3. **Blank panel on a storage error.** `ui/hooks/useExtensionState.ts` has no `.catch`; it also reloads on every
   `storage.onChanged` event regardless of area or key. `SiteAccess.tsx` has the same missing catch.
4. **UI reports success before the worker does.** 19 `void sendCommand(...)` calls in `ui/` and the History page drop
   `{ ok: false }`: Undo says "Restored", Reopen and Delete show their toasts whatever happened.
5. **New task start is three commands.** `TaskBreakdown.tsx` sends `task/save`, `task/setActive`, `timer/start`
   separately; a failure midway leaves a task with no timer. Needs one worker command (design change).
6. **Settings writes race.** `shared/storage.ts` `updateSettings` is a read-modify-write outside the queue, called
   from the content script, Settings, BlockingView and Welcome. Two quick site toggles lose one. DESIGN §2.3 allows
   page-side settings writes but says the content script writes nothing.
7. **Timer and focus writes aren't safe to repeat after a kill** (principle 11): `resumeTimerNow` writes
   `phasePausedMs` before the transition, `setFocus(true)` resets `startedAt` and sets blocking before focus,
   `setBlocking(false)` removes rules before writing `blockingOn`.
8. **`isCommand` isn't exhaustive.** `COMMAND_TYPES` in `shared/messages.ts` is a hand-kept twin of the `Command`
   union; a command missing from it is dropped silently.
9. **Check-in and step toggle disagree** on whether a task with no steps is done (`tasks/worker.ts`).

Dead code (verified by grep): `delayPhase`; `canAddBlockedSite`; the dead shader uniforms and the disabled chest-marks block in `ui/bird/`; about 15
exports used only in their own file. `calendar/free-window.ts` is unused but DESIGN says "You're free until" ships.
`features/goal/weekly.ts` and `features/tasks/clone.ts` have no caller yet but are the pure logic for planned
features (DESIGN §9.10, §9.12, §9.14): keep them.

Structure: `Panel` (448 lines, complexity 81), `options/main.tsx` (650 lines), `stats-tab.tsx`, `welcome/steps.tsx`,
`BuddyView` (complexity 32), `timer/worker.ts` and `stats.ts` need splitting. Day maths is written five ways;
"counts as a pomodoro" four. `formatClock` is imported from a component file. Platform calls sit inline in six
components. Tests redeclare `T0` in 13 files and stub `fakeBrowser` by hand in 5, use real sleeps in 4, and hold
~28 `as unknown as` casts.

## Open pull requests

PRs #760–#767 are open and change `Panel.tsx`, `TimerControls.tsx`, `TaskBreakdown.tsx`, `SavedTasks.tsx`,
`SignIn.tsx`, `options/main.tsx`, `task-history/*`, `worker/controller.ts`, `worker/state-port.ts`,
`shared/messages.ts`, `shared/links.ts`, `features/stats/*`, `features/plan/limits.ts`, `features/auth/worker.ts`,
`features/buddy/buddy-state.ts` and their tests. **Stage A leaves those files alone** so it doesn't conflict with
them. Stage B touches them after those PRs land.

## Stage A: now (stacked on PR 1)

Each item is one PR on top of the previous. Behaviour stays the same unless the item says it fixes a bug.

- [x] **A1. Delete dead code.** `delayPhase`; dead shader uniforms
  and the chest-marks block; un-export same-file-only exports (`ui.md` §3, `features-platform.md` D2–D5, D7,
  `features-core.md` dead-code list, `worker-shared.md` dead code), skipping the open-PR files. Keep
  `free-window.ts` (owner decision below).
- [x] **A2. Fix error isolation and the calendar disconnect** (findings 1, 2, 3). Failing test first for each.
  `requestToken` tells "needs the user" from "failed"; failure skips the refresh instead of disconnecting. Each
  reconcile step, alarm handler and timer-event listener runs in its own try/catch and logs. `useExtensionState`
  and `SiteAccess` catch and filter `onChanged` by area.
- [x] **A3. Test hygiene.** A shared `tests/support/` module (`T0`, a typed `fakeBrowser` stub, task and session
  builders); replace the real-clock sleeps and the `as unknown as` casts in test files outside the open-PR list;
  lower `scripts/code-rules-baseline.json`.
- [x] **A4. Naming sweep, source.** Fix `id-length` and `id-denylist` warnings in `src/` files outside the open-PR
  list (`catch (error)`, `tasks.map((task) => ...)`). Pure renames.
- [x] **A5. Naming sweep, tests.** The same for `tests/` outside the open-PR list, plus option objects for the four
  `max-params` test helpers.

## Stage B: after #760–#767 land

- [ ] B1. Handle command results in the UI and History (finding 4).
- [ ] B2. `isCommand` exhaustive via `satisfies Record<Command["type"], true>` (finding 8).
- [ ] B3. Split `Panel.tsx`, `options/main.tsx`, `stats-tab.tsx`, `tasks-tab.tsx`, `welcome/steps.tsx`, `BuddyView`
  (`ui.md` chunks 8–10, `entrypoints.md` chunks 9–15). One PR per file.
- [ ] B4. Shared day maths and `isPomodoro`; split `stats.ts`, `timer/worker.ts`, `bookkeeping.ts`
  (`features-core.md` C8–C10).
- [ ] B5. Move `formatClock` to `features/timer/`; one shared `NumberStepper`, `ToggleRow`, `Segmented` reuse.
- [ ] B6. Parse at the boundary: storage reads, port snapshots, Supabase and Google responses (remove the `as`
  casts; lower the baseline).
- [ ] B7. Naming sweep over the remaining files (115 `id-length`/`id-denylist` warnings left, all in the open-PR files),
  and the sleeps and casts left in `auth/worker.test.ts` and `state-port.test.ts`.
- [ ] B8. Deflake `popup-no-scroll.spec.ts` "tasks view scrolls its list inside the card": it failed once on a
  docs-only change (#769) and passed on re-run, so it races layout. Wait for the list to settle before asserting.
- [ ] B9. Delete this plan and `code-audit/` once Stage B is done.

## Stage B swarm (2026-12-19)

#760–#774 are merged. The base PR adds `ui/hooks/useCommand.ts`: `const { run, error } = useCommand()`; `run(command)`
returns `Promise<boolean>` (true on `ok`) and sets `error` to the worker's message on `{ ok: false }`. Show it with the
repo's existing `{error && <p role="alert">{error}</p>}`. Each worker below owns only its files, branches from
`claude/epic-hamilton-qb8y5t`, and opens one PR with that branch as its base. Its job in its own files: B1 (every
`void sendCommand` goes through `useCommand`; a toast or view change that says something happened, such as "Done" or
"Restored", appears only after `run` returns true), B3 (split functions over 40 lines and components over the
`complexity` limit into named pieces in the same folder), and B7 (fix every lint warning in the owned files). Touch no
other file except to update an import of something you moved.

| Worker | Owns | Also |
| --- | --- | --- |
| W1 panel | `ui/components/Panel.tsx`, `Panel.css`, `entrypoints/panel/**`, `entrypoints/popup/**` | Undo toast after the command lands |
| W2 options | `entrypoints/options/**`, `entrypoints/welcome/**` | |
| W3 history | `entrypoints/task-history/**` | |
| W4 timer UI | `TimerControls`, `TaskBreakdown`, `SavedTasks`, `CheckIn`, `ActiveSteps`, `ExtendOffer`, `StopwatchControls` (all in `ui/components/`), `entrypoints/content/PlayerTime.tsx`, `entrypoints/blocked/**` | B5: move `formatClock` to `features/timer/clock.ts` |
| W5 site UI | `SignIn`, `CalendarNext`, `BlockingView`, `AllSitesBanner`, `UpgradeNote`, `BlockList`, `SiteAccess`, `Buddy.tsx`, `Toast`, `Room`, `NavBar` (in `ui/components/`), `entrypoints/content/**` except `PlayerTime.tsx` | `SignIn`: drop the unreachable try/catch, parse `auth/password` data |
| W6 features | `features/stats/**`, `features/timer/**` (not `clock.ts`), `features/plan/**`, `features/buddy/**`, `features/tasks/**` | B4 |
| W7 boundary | `shared/**`, `worker/**`, `features/auth/**`, `features/calendar/**`, `ui/hooks/**` | B2, B6, the `auth/worker.test.ts` and `state-port.test.ts` sleeps and casts |
| W8 e2e | `tests/e2e/**` | B8 |

Each worker also owns the tests of its files. B5's shared `NumberStepper`/`ToggleRow`/`Segmented` and B9 come after.

## Owner decisions

1. **New task start as one command** (finding 5) and **settings writes through the worker** (finding 6): both add a
   command and change DESIGN §2.3. Do them?
2. **Crash-safe timer, focus and blocking writes** (finding 7): reorder writes so a retry converges. Worth a stack of
   its own with an adversarial review.
3. **Sign-out and the calendar:** sign-out leaves `calendarConnected`, cached event titles and the Google token. Clear
   them on sign-out? (`features-platform.md` B2)
4. **`calendar/free-window.ts`:** wire "You're free until" into the panel, or delete it and fix DESIGN?
5. **`proPreview`:** ROADMAP already tracks replacing it; #764 still uses it.

## Verification for every PR

`pnpm typecheck && pnpm lint && pnpm test` and `node scripts/check-code-rules.mjs` from the repo root, green. The
lint warning count goes down and never up. Run `pre-pr` and put its report in the PR.
