# Audit: extension/src/worker/** and extension/src/shared/**

Scope is small (638 lines in 16 files). No file is near the 250-line limit. Typecheck/test were not re-run (read-only audit). Confidence is stated per finding.

## Lint warnings in scope (9, all mechanical)
- worker/controller.ts: `h` (l.14), `e` (l.59), `run` complexity 12 > 10 (l.41)
- worker/alarms.ts: `h` (l.10)
- worker/state-port.ts: `t` (l.21)
- shared/messages.ts: `e` (l.65), `m` (l.121)
- shared/number-input.ts: `n` (l.2)
- shared/storage.ts: `s` (l.103)

## 1. Bugs and correctness risks
1. **`isCommand` silently drops any command missing from `COMMAND_TYPES`** (shared/messages.ts:68-109 vs union l.5-48). The Set is typed `Set<Command["type"]>`, which checks each entry is valid but not that every union member is listed. A new `Command` added to the union without the list entry gets `return false` in background.ts:66 and the caller waits forever on `sendMessage` (no response). Confidence high that the gap exists today only as a latent trap (all 40 types currently listed, verified by count/grep); fix is structural (see chunk 2).
2. **`reconcile()` has no step isolation** (worker/reconcile.ts:11-19). If `reconcileTimer` throws, focus/peeks/buddy-script sync inside the queue are skipped, and after the queue `reconcileCalendar/Plan/Usage` never run. Called with `void reconcile()` in background.ts:57,59, so the failure is also an unhandled rejection with no log. Confidence medium (depends on whether those functions can throw; calendar/plan do network).
3. **`updateSettings` is an unqueued read-modify-write on `storage.sync`** (shared/storage.ts:74-80), called from content script (BuddyView.tsx:194,250,260), options (main.tsx:354), BlockingView.tsx:62, welcome/steps.tsx:110. Two near-simultaneous writers (e.g. dragging the buddy while Settings saves, or two tabs toggling blocklist) read the same base and one patch is lost. Also bypasses the single-writer rule; DESIGN §2.3 l.93 documents this as the one exception, so it is a documented design risk, not a violation. Confidence high that the lost-update window exists, low that users hit it. Doc inconsistency: DESIGN l.153 says the content script "writes no storage itself" but BuddyView.tsx calls `updateSettings` for corner/hide.
4. **`getLocal` returns the shared `DEFAULT_LOCAL[key]` object** (shared/storage.ts:86) when the key is unset, so `tasks`, `presets`, `sessions`, `transient`, `peeks`, `usage` are shared mutable defaults; any caller that mutates in place corrupts the defaults for the whole worker lifetime. `loadLocalState` (l.94) has the same shallow copy. No mutation found in worker/shared; risk is latent. Confidence low-medium.
5. **`snapshotAt` pushes can arrive out of order** (worker/state-port.ts:57-62). Each storage change fires `void snapshotAt().then(post)`; two overlapping async reads may resolve in reverse order and post an older snapshot last. Confidence low (storage reads usually resolve in order).
6. **Unhandled rejections in alarm routing** (worker/alarms.ts:11): a throwing handler (queued or not) rejects `route`, which is a listener nobody awaits; nothing logs it. Same pattern: `controller.ts:63-64` swallows listener errors with `.catch(() => undefined)` (intentional for telemetry, but silent). Confidence medium.
7. `isCommand` validates only `type` (and `surface` for usage/opened), not payload shape (messages.ts:113-122). Extension pages are trusted and content script may send only 4 payload-free commands (sender.ts:3-8), so exposure is nil today; it is a boundary-parsing gap (principle 6) if any payload command is ever added to `CONTENT_SCRIPT_COMMANDS`. Confidence high on the gap, low on impact.

## 2. Architecture rule violations
- No worker module is imported by `src/ui/**` or content/popup/options/panel/blocked entrypoints (grep for `@/worker` and `features/*/worker` outside background.ts returned nothing).
- No `setLocal`/`storage.local.set` from pages or content script (only `features/auth/supabase.ts:11`, worker side).
- Layering inversion: `shared/*` imports from `features/*` (storage.ts -> features/plan/limits, features/timer/machine, features/timer/types; messages.ts -> features/usage/events; types.ts -> features/plan, usage, timer, and inline `import("@/features/stopwatch/time")` at types.ts:80,85). The content script pulls `shared/storage.ts` (use-synced-settings.ts:3), so the content bundle includes timer machine and plan limits. No secrets or page reads involved; this is a dependency-direction smell (CLAUDE.md says shared is cross-context, features sit above it).
- Settings writes from the content script: see 1.3.

## 3. Dead code (verified by grep over extension/src and tests)
- `worker/state-port.ts:8` `export { STATE_PORT }` re-export: used only by tests/worker/state-port.test.ts (production imports it from `features/buddy/buddy-state`). Delete the re-export, import from the source in the test.
- `worker/state-port.ts:43` `buildSnapshot`: no production caller, only tests. Either make it the thing `registerStatePort` uses, or fold into tests via the port. Test-only export.
- `worker/controller.ts:9` `export type Handler`: no importer outside the file; drop `export`.
- `shared/types.ts:65` `FocusState` exported, no importer outside types.ts (used by `LocalState`); `ParkedTimer` and `TimerPreset` are imported by one file each: fine. Only trim `export` if you want tight surface (low value).
- `shared/links.ts`: all four URLs used. `shared/reconnect.ts`, `with-timeout.ts`, `preview.ts`, `theme.ts`, `host.ts`, `number-input.ts`: all used.
- All 40 `Command` types have a handler and at least one sender; no unused message types found. All storage keys read outside storage.ts/types.ts at least twice (`calendarHintDismissed`, `siteBannerDismissedUntil` least used, both live).
- `shared/types.ts:117` `BuddyAnimationState` lives in shared but is derived by features/buddy; fine.
- No unused files in worker/ or shared/.

## 4. Duplication and special cases
- **Command list twice**: union (messages.ts:5-48) and `COMMAND_TYPES` (l.68-109). Derive one from the other (see 1.1).
- **`e instanceof Error ? e.message : String(e)`** appears in messages.ts:66, controller.ts:60, ui/components/SignIn.tsx:55. One `errorMessage(error)` in shared.
- **Defaults merge twice**: `getLocal` (storage.ts:84-87) and `loadLocalState` (l.89-97) both do "stored ?? default"; `loadLocalState` is used once (useExtensionState.ts:32).
- **Stopwatch/timer exclusion is a special case in the dispatcher** (controller.ts:47-53 hardcodes three command types) and a second copy of the rule is in focus/worker.ts:36 and stopwatch/worker.ts:19. Move to a `GUARDS`/exclusion table next to `UNQUEUED_COMMANDS`, or into the handlers, one place.
- **Gated mark-needs-sign-in**: `queued ? mark() : enqueue(mark)` (controller.ts:43-44) leaks the queued/unqueued flag into `run`; the same flag appears in alarms.ts (`queued`). One helper `inQueue(queued, fn)`.
- `timerConfig(s)` (storage.ts:103) hand-copies four fields; `Pick<Settings, ...>`/destructure is simpler; 3 callers only.

## 5. Code-style violations
- Rule 1 (names): the 9 lint items above plus `snap`, `cmd`, `fn`, `msg` abbreviations throughout (controller.ts, alarms.ts, messages.ts:113 `msg`), `h`, `out` (storage.ts:92), `tail` ok.
- Rule 3/4 (one concern, one abstraction level): `controller.ts` `run` (l.41-66) does sign-in gating, stopwatch exclusion, handler lookup, error mapping and listener fan-out. Split into `checkGate(cmd)` returning a failure or null, then `invoke(handler, cmd)`. This also clears complexity 12.
- Rule 5: `state-port.ts` has `snapshotAt` at top before the exported entry points; reorder `registerStatePort` first, with `pushSnapshots` helper extracted from the nested listener.
- Rule 7 (nesting): `registerStatePort` has onConnect -> push -> then -> callback (4 levels, l.48-70). Extract `openStatePort(port)`.
- Rule 8: `snapshotAt` reads four storage keys inline in decision code; fine as is, but `browser.storage.onChanged` listener setup is inline in `registerStatePort`.
- Rule 6/engineering 6: boundary parsing absent for `getSettings` (storage.ts:68-71 casts `stored[SETTINGS_KEY] as Partial<Settings>`), `getLocal` (l.86 `as LocalState[K]`), `loadLocalState` (l.91,93,96: `as Partial<LocalState>`, `as Record<string, unknown>`, `as unknown as LocalState`), `sendCommand` (messages.ts:62 `as CommandResult | undefined`), `controller.ts:16` `as unknown as Handler`. These are the 5 `as` casts on external data in scope; synced settings from an older version or another browser have no validation, so a bad stored value flows straight into timers.
- Rule 10/9: no file over 250 lines; `types.ts` mixes settings, task, session, focus, calendar, buddy types (120 lines, acceptable). `shared/` has 11 files; borderline for rule 9 but no clear subfolder split except `types.ts`+`storage.ts` vs small utilities.
- Rule 11: `UNQUEUED_COMMANDS` list and `CONTENT_SCRIPT_COMMANDS` are well placed. `SETTING_RANGES` sits in `number-input.ts`, which is a settings concern, not an input concern: rename to `setting-ranges.ts` or move to features/settings.
- Rule 12 / principle 21: no restating comments found in scope (there are almost none). Missing why-comments worth adding: why `UNQUEUED_COMMANDS` skip the queue (network calls hold it), why `queued:false` alarms exist, why `setAccessLevel` (background.ts:30).
- Engineering 7: `Command` payload ids are bare `string`s (taskId, stepId); brand ids optionally.

## 6. Tests (scope: tests/worker, tests/shared)
- tests/worker/state-port.test.ts:152,181,205 `port as unknown as chrome.runtime.Port` (3 casts) and l.206 `await new Promise((r) => setTimeout(r, 10))` real-clock sleep: use `vi.useFakeTimers()` + a typed `FakePort` fixture.
- tests/worker/reconcile.test.ts:27 `fakeBrowser as unknown as Record<string, unknown>`.
- state-port.test.ts (209 lines) repeats the same four `getLocal` stub setups; extract a `seedState(overrides)` fixture.
- tests/shared/messages.test.ts only checks 2 spot types; it does not assert every `Command` type passes `isCommand`, so the drift in 1.1 is untested.
- tests/worker has no test for `controller.ts` gating/stopwatch exclusion/listener fan-out or `alarms.ts`/`queue.ts` ordering (grep: no tests import them directly) other than indirectly via features. This is the highest-value gap.

## Proposed PR-sized chunks (deletions, bug fixes, reshaping)

### Chunk 1 (delete): Drop dead exports in worker/
- Files: worker/state-port.ts, worker/controller.ts, tests/worker/state-port.test.ts
- Changes: remove `export { STATE_PORT }` and import it from `@/features/buddy/buddy-state` in the test; drop `export` from `Handler`. Decide `buildSnapshot`: keep, but have `registerStatePort` not duplicate it, or move test coverage to the port.
- Risk: very low. Verify: `pnpm typecheck && pnpm lint && pnpm test`.

### Chunk 2 (bug): Make `isCommand` exhaustive
- Files: shared/messages.ts, tests/shared/messages.test.ts
- Changes: replace the Set with `const COMMAND_TYPE_FLAGS = { "preset/save": true, ... } satisfies Record<Command["type"], true>` and test `Object.keys(...)` all pass `isCommand` (usage/opened with a valid surface). Compile error on any union drift.
- Risk: low. Verify: add a Command to the union locally and see typecheck fail; unit test.

### Chunk 3 (bug): Isolate `reconcile` steps and log alarm/handler failures
- Files: worker/reconcile.ts, worker/alarms.ts, tests/worker/reconcile.test.ts
- Changes: run each step in try/catch via one `runStep(name, fn)` that `console.error`s; same wrapper in `route`. Preserve queue order.
- Risk: low-medium (error swallowing must stay visible via log). Verify: new reconcile test where `reconcileTimer` throws and focus still runs.

### Chunk 4 (bug): Settings write safety
- Files: shared/storage.ts, BuddyView.tsx, DESIGN.md §2.3 and l.153
- Changes: serialise `updateSettings` per context (module-level promise chain) or send a `settings/update` command through the worker queue (preferred, matches CLAUDE.md single-writer rule; requires adding to CONTENT_SCRIPT_COMMANDS deliberately and DESIGN update). Fix the DESIGN l.153 statement either way. Deep-copy defaults in `getLocal`.
- Risk: medium (behavior of settings propagation). Verify: unit test two concurrent `updateSettings` keep both patches; manual e2e of drag + settings.

### Chunk 5 (reshape): Controller `run` split + guard table
- Files: worker/controller.ts, focus/stopwatch workers, new tests/worker/controller.test.ts
- Changes: extract `rejectIfGated`, `rejectIfStopwatchRunning` (table `STOPWATCH_BLOCKED_COMMANDS`), `invokeHandler`, `notifyListeners`; add `errorMessage()` to shared and use in messages.ts/controller.ts/SignIn.tsx; rename `h`, `e`, `fn`, `cmd`, add why-comments for UNQUEUED and queued flag. Add tests for gating, stopwatch exclusion, unknown command, thrown handler, listener failure.
- Risk: medium (central path); behavior-preserving. Verify: new tests plus `pnpm test`; complexity warning gone.

### Chunk 6 (reshape): Boundary parsing for storage
- Files: shared/storage.ts (maybe new shared/parse-settings.ts)
- Changes: `parseSettings(unknown): Settings` (clamp via SETTING_RANGES, enum checks like `parseTheme`) and one `withLocalDefaults(stored)`; delete `loadLocalState` duplication; remove 5 `as` casts; rename `s`, `out`; move `SETTING_RANGES` to `setting-ranges.ts`.
- Risk: medium (must not drop unknown/old keys users have). Verify: storage tests with old/garbled values; lower baseline with `node scripts/check-code-rules.mjs --update-baseline`.

### Chunk 7 (reshape): state-port and test fixtures
- Files: worker/state-port.ts, tests/worker/state-port.test.ts, tests/worker/reconcile.test.ts
- Changes: top-down order, extract `openStatePort(port)`/`pushSnapshot`, serialise pushes (sequence number) to fix 1.5, rename `t`; tests use `FakePort` fixture + fake timers, remove 4 `as unknown as` and the real sleep.
- Risk: low. Verify: tests pass; baseline lowered.

### Chunk 8 (reshape, optional): Layering of shared/
- Files: shared/types.ts, storage.ts, messages.ts and imports
- Changes: replace inline `import("...")` types with top imports (rule 7); decide whether `LocalState` defaults depending on features/* should move to a `features/state/` module. Larger; do last or skip.
- Risk: medium (import churn). Verify: typecheck, lint (no-restricted-imports), build.
