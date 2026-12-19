# Audit: extension/src/features/{timer,tasks,stats,plan,usage,stopwatch,goal,preset}

Read-only. Paths are relative to /home/user/Plover/extension. Confidence in brackets.
Scope sizes: timer 746 lines (worker.ts 386), tasks 372, stats 292, plan 237, usage 261, stopwatch 102, goal 47, preset 39. No file is over 400 lines; stats.ts (292) and timer/worker.ts (386) are over the ~250 guide.

## Lint warnings summary (new style rules, scope only)
Source files: stats/stats.ts 35 (all id-length: `s`, `t`, `d`, `g`, `a`, `b`); tasks/worker.ts 17 (16 id-length + max-lines 142 on registerTaskHandlers); timer/worker.ts 13 (10 id-length, applyTransition 73 lines + complexity 14, registerTimerHandlers 57 lines); timer/bookkeeping.ts 7 (bookkeep: 62 lines, complexity 24, 6 params, 4 id-length); usage/events.ts 5 (eventForCommand 57 lines, complexity 19, 3 id-length); tasks/history.ts 6; tasks/parking.ts 4; stopwatch/worker.ts 3 (registerStopwatchHandlers 74 lines, complexity 11); goal/weekly.ts 3; preset/worker.ts 3; usage/worker.ts 2; tasks/active-step.ts 2; tasks/clone.ts 1; timer/machine.ts 1 (beginPhase 5 params). plan/ has none in src.
Tests: timer/worker.test 11, bookkeeping.test 13, stats.test 14 (+1 max-params), history.test 11 (+1 max-params), plan/enforcement.test 6, goal/weekly.test 6 (+1 max-params), tasks/worker.test 5, others 1-4 each. Nearly all id-length (`t`, `s`, `e`, `r`) and `err`/`res` id-denylist (plan tests).

## 1. Bugs and correctness risks

B1. Non-atomic multi-write transitions in the service worker, timer/worker.ts:176-200 (resumeTimerNow) [medium confidence, real but narrow]. It does `setLocal({phasePausedMs: phasePausedMs + pausedMs, justFiveUntil})` and only then `applyTransition(resume...)`. If the worker is killed between the two writes, `timer.pausedAt` is still set, so the retry adds `pausedMs` a second time (principle 11: converge after a kill). Fix: fold the phasePausedMs/justFiveUntil update into the same `setLocal` that applyTransition performs (pass it through bookkeep), or write timer state first and derive pausedMs from a stored `pausedAt` once.

B2. settleJustFive (timer/worker.ts:158-173) [medium]. Clears `justFiveUntil`, then `applyTransition(pauseTimer)`, then a separate `setLocal({transient: {...await getLocal("transient"), extendOffer: true}})`. A kill between steps leaves the timer paused with `justFiveUntil` null and no `extendOffer`, so the user never sees the offer. Also reads transient again after await (read-modify-write outside the same step).

B3. applyTransition listener loop (timer/worker.ts:140-142) [medium]. `for event of events { for fn of listeners await fn(event) }`: a throwing listener (e.g. calendar listener at features/calendar/worker.ts:164-180 calling `stopAndPark`, which re-enters applyTransition) aborts remaining listeners AND remaining events, after state is already persisted. Also nested re-entry means the outer loop keeps delivering the now-stale event (`phase-started` break) to later listeners (background.ts:49 notifyCheckIn, usage) after the inner stop has made state idle. No catch, no ordering contract. Fix: collect events, deliver via per-listener try/catch.

B4. checkin/answer vs step/toggle disagree on "task done" (tasks/worker.ts:110 vs :80) [high]. toggle uses `steps.length > 0 && every(done)`; checkin uses `steps.every(done)`, which is true for a task with zero steps, so a checkin answer for a stepless target task sets `doneAt`. Same rule written 3 times (toggle, checkin, markDone); extract `withStepsDone(task, now)`.

B5. stopAndPark reads `tasks`/`transient` before `applyTransition` and writes `tasks: tasks.map(...)` after (timer/worker.ts:343-374) [medium]. Anything the listeners write to `tasks` during applyTransition (none today, but calendar listener and future ones run inside) is overwritten with the stale array. It also does the `transient` read-modify-write after await. Re-read tasks right before the write.

B6. task/markDone (tasks/worker.ts:140-155) [low-medium]. Sets `doneAt`, calls stopAndPark (which re-arms `checkInPending` with `checkInTaskId` = the done task when a check-in is pending, timer/worker.ts:362-369), but never clears the check-in for the done task as task/delete (:171-177) and clearDone (:187-195) do. Results in a pending check-in about a finished task.

B7. Swallowed errors. usage/worker.ts:314-316 bare catch plus `if (error) return` at :306 hide failed flushes entirely (outbox grows to the 500 cap silently dropping oldest events: events.ts:113-119). plan/worker.ts:46-48 collapses every failure into `{kind:"failed"}` (acceptable by design since failure keeps prev plan; low). controller.ts catch (outside scope) returns the message to callers. [high that it swallows; severity low]

B8. Duplicate min-session threshold with different code: stopwatch/worker.ts:192 `< 1000` vs timer/bookkeeping.ts:4 `MIN_SESSION_MS = 1000` [high, low severity]. Behaviour matches today; will drift.

B9. plan/limits nextPlanState (plan/limits.ts:219-231) [low]. On a "failed" fetch the stored plan (including a trial-derived "paid") is kept up to 7 days from last success, even after `trialEndsAt` passed; the `ponytail:` comment only mentions the 6 h refresh gap. Expiry should be re-evaluated against `prev.trialEndsAt` on failure.

B10. preset/save validation (preset/worker.ts:5) `typeof cmd.name === "string"` on a value typed `string` is validation for an impossible state inside, while the real boundary (message parse in shared/messages) does not validate it [medium]. Either parse in messages.ts or drop the check.

B11. Gate inconsistency: preset handlers are registered only when `proPreview` (preset/worker.ts:3 early return) but stopwatch handlers are registered always and check `proPreview` at call time (stopwatch/worker.ts:4). The commands exist in messages.ts and extension-page senders can send `preset/*` -> "Unknown command" in prod vs "Preview disabled." for stopwatch [high; low severity].

## 2. Architecture rule violations
- No UI/page imports of worker modules found in scope; `src/ui/**` and `entrypoints/task-history` import only pure files (stats, history, parking, limits, active-step, progress, time). OK.
- tasks/worker.ts imports from timer/worker.ts and focus/worker.ts imports startRecentNow from tasks/worker.ts while tasks -> timer: acyclic but timer/worker.ts is imported by 5 worker modules (tasks, focus, calendar, usage, background) via `onTimerEvent`/`stopAndPark`. Module-level `listeners` array in timer/worker.ts:56 is mutable module state reset by `listeners.length = 0` at :259 (principle 8); a cleaner shape is an explicit event bus in `src/worker/`. [observation]
- stopwatch/start: the "Stop the stopwatch first" guard for timer commands is in worker/controller.ts:57-62 (outside scope) rather than in the timer/tasks handlers; the stopwatch/timer mutual exclusion is split across two places.
- Command-queue: all state writes in scope happen in handlers/alarms run through the queue, except `refreshPlan` (plan/worker.ts:66: fetch outside, write enqueued, correct) and `flushUsage` (reads outside, writes enqueued; correct). `plan/refresh` and `onAlarm(PLAN_ALARM,{queued:false})` rely on refreshPlan enqueuing itself; `reconcilePlan` (:75) awaits a network call (10 s timeout) and is called from reconcile (check it is not inside the queue: reconcile.ts:11 wraps in enqueue, so a 10 s fetch holds the queue - needs confirmation, [medium]).
- Secrets: nothing in scope exposes tokens to content script; `task/startRecent`, `timer/pause`, `timer/resume` are the content-script commands (worker/sender.ts:3-8) and all go through handlers here.

## 3. Dead code (verified with grep over extension/src and tests)
- features/goal/weekly.ts: `weekStart`, `focusedDays`, `goalProgress` have no importer in src (only tests/features/goal/weekly.test.ts). Whole feature dir + test is dead. No `goalDays` setting exists. [high]
- tasks/clone.ts `cloneTask`: no importer in src; test only. Dead file. [high]
- timer/machine.ts `delayPhase` (:262): test only. [high]
- plan/limits.ts `canAddBlockedSite`, `lockedSites`: test only. `clampWorkMs`, `maxWorkMinutes`, `isFreeWorkMinutes` are exported but used only inside limits.ts (un-export, keep tests through public functions). [high]
- `applyTransition` exported (timer/worker.ts:93) but no importer outside the file or in tests: un-export. `USAGE_SURFACES`, `OUTBOX_CAP`, `PLAN_ALARM` exported, used elsewhere only in-file/tests: un-export (PLAN_ALARM used by a test).
- `sortSavedTasks` returns `{open}` wrapper (tasks/parking.ts:361-372), callers only read `.open`; second param name mismatch. `plural` in parking.ts (:7) is unrelated to parking and used only by task-history entrypoint: move next to formatDuration in history.ts.
- `Summary.cycles` etc. all used. `startOfDay` in stats.ts is not exported (fine).
- Stale flag: `proPreview` gating (shared/preview.ts) used by preset and stopwatch; if these features are shipping, delete the flag; if not, they are unfinished-feature code paths in prod bundle [needs owner decision].

## 4. Duplicated logic / special cases
- Day arithmetic implemented 5 ways: `dayStart` (tasks/history.ts:228), `startOfDay` (stats.ts:37), `dayOffset` (stats.ts, last fn), `weekStart` (goal/weekly.ts), `rangeStart` week branch (stats.ts:65-72), plus inline `new Date(y,m,d+i)` in dailyFocus and focusedDays. One `src/shared/day.ts` (`startOfDay`, `addDays`, `startOfWeek`) replaces all.
- Focus time formula: `taskStats` (history.ts:9-12) re-implements `focusMs` from stats.ts:32. "Counts as a pomodoro" = `completed && mode !== "stopwatch"` is written in taskStats, summarize, dailyFocus, focusByTask, groupCycles (5 places); give it a name `isPomodoro(session)`. Same for `phase === "work"` + in-range filters (3 places).
- "Untitled task" literal duplicated (stats.ts UNTITLED const vs cycleTaskTitles literal).
- Sort by `lastActiveAt ?? createdAt` duplicated: parking.ts sortSavedTasks vs stats.ts inProgressTasks. `matchesQuery` lowercasing duplicated between vaultSearch/inProgressTasks.
- Task completion computation (see B4) and the `{ ...transient, checkInPending:false, checkInTaskId:null }` literal (tasks/worker.ts:115, 175, 193) -> `clearCheckIn(transient)`; `celebrateUntil: Date.now()+CELEBRATE_MS` twice.
- endBy validity handled three times: tasks/worker.ts:31 (`endBy > now ? min : plan`), timer/worker.ts:122 clampEndBy, machine.ts:148 `endBy > nowMs`.
- Special-casing: timer/worker.ts `startsWaiting` + `awaitingAfter` + `waitForStart` express one rule ("awaiting start") in three functions reading different state; modeling it as a phase flag in TimerState (principle 5) would remove `transient.awaitingStart` + `pausedAt` coupling. Also `justFiveUntil` + alarm + extendOffer are three pieces of state that must agree (principle 5).
- Repeated `getLocal("timer").phase !== "idle"` checks (tasks/worker.ts:19,40; stopwatch:4; preset:20): `isTimerRunning`.

## 5. Code-style violations (code-style / principles)
- Rule 3/4: tasks/worker.ts `registerTaskHandlers` is 142 lines with inline handler bodies (step/toggle, checkin/answer, markDone) -> table of `registerHandler("x", handleX)` plus named functions. Same for registerStopwatchHandlers (74), registerTimerHandlers (57).
- Rule 3/7: `bookkeep` (timer/bookkeeping.ts:25) 62 lines, complexity 24, 6 params, mutable `let` sections for sessions/cycleId/phasePausedMs/phaseStartedAt/transient: split into `recordedSession`, `nextCycleId`, `nextPhaseTiming`, `nextCheckIn`; take one input object.
- Rule 3: `applyTransition` (timer/worker.ts:93) 73 lines: loads 8 keys, computes bookkeeping, writes, manages 3 alarms, clears notification, updates badge, fans out events. Split into `loadBookkeepingInput`, `persistTransition`, `syncTimerAlarms`, `emitTimerEvents`.
- Rule 3: `eventForCommand` (usage/events.ts:46) complexity 19: replace the switch with a `Partial<Record<Command["type"], (cmd, data, ctx) => ...>>` table.
- Rule 4/8: platform calls inline in decision code: timer/worker.ts uses `browser.alarms.create/clear` in 10 places with 3 alarm names; wrap as `scheduleAlarm/cancelAlarm`. tasks/worker.ts:117 `browser.notifications.clear("checkin")` hardcodes the id that timer/worker.ts owns as CHECKIN_NOTIFICATION. Plan worker builds a Supabase query inline.
- Rule 1: single-letter names everywhere listed in the lint summary; `e` in catch (controller, out of scope), `opts` in machine.ts startTimer/tick, `o`-style names.
- Rule 6/principle 6 (`as` on external data): plan/worker.ts:42 `(data as {plan?: unknown} | null)?.plan` on a Supabase response; usage/events.ts:41-43 `data as Record<string, unknown>` on `CommandResult.data` (untyped `data` on the result type is the real issue: give per-command result types).
- Rule 12: comments are mostly fine. `plan/limits.ts:222` `// ponytail:` uses a non-standard marker for a valid why-comment (keep text, drop marker if ponytail lint is not enforced); `usage/worker.ts:315` comment is a why, keep; `timer/machine.ts:160` is a why, keep.
- Rule 5: timer/worker.ts is not top-down: `registerTimerHandlers` (:258) sits mid-file with helpers `settleOverdue`/`stopAndPark`/`reconcileTimer` after it, and `notifyCheckIn` leads. tasks/worker.ts exports helpers before the register function (acceptable).
- Rule 9/10: timer/worker.ts (386) mixes alarms, just-five logic, check-in notification, transition application, stop/park and reconcile: split into `timer/transition.ts`, `timer/just-five.ts`, `timer/check-in.ts`, `timer/worker.ts`. stats.ts (292) mixes summary, per-day, per-task, cycles, CSV export and task search: split `stats/summary.ts`, `stats/cycles.ts`, `stats/export-csv.ts`, and move vaultSearch/inProgressTasks/paginate to `tasks/`. History formatting (`formatDuration`, `lastWorkedLabel`, `groupDoneByDay`) in tasks/history.ts is UI formatting beside `taskStats`.
- Principle 5: `Task`/`Session` consumers pass `taskId: string | null` and `string` ids unbranded; `mode?: "stopwatch"` + `phase` for sessions is a two-field encoding of 4 kinds (work/stopwatch/shortBreak/longBreak): model `kind`. `pausedMs ?? 0` reappears in 3 places since the field is optional.
- Principle 7: `Plan` handled with ternaries rather than a per-plan limits table; fine at 2 values.

## 6. Tests
- Real-clock sleep: tests/features/usage/worker.test.ts:36 `await new Promise((r) => setTimeout(r, 0))` (baselined); replace with `vi.waitFor` or flushing the queue + microtasks.
- `as unknown as`: tests/features/plan/enforcement.test.ts:66 `fakeBrowser as unknown as Record<string, unknown>` (baselined 1).
- Internals pinned: timer/bookkeeping.test.ts (555 lines) tests `bookkeep`'s 6-argument internal contract directly; behaviour is visible through `applyTransition`/worker tests. tests/features/timer/machine.test.ts covers delayPhase (dead). tasks/clone.test.ts, goal/weekly.test.ts, parts of plan/limits.test.ts cover dead code and should be deleted with it.
- Duplicated setup: timer/worker.test.ts (811 lines), tasks/worker.test.ts (448) and plan/worker.test.ts each rebuild task/session/transient fixtures and signed-in setup; a `tests/fixtures/{task,session,transient}.ts` builder removes it. usage/worker.test.ts `signedIn()`/`settle()` duplicate other worker tests.
- id-length/denylist/max-params warnings in tests are mechanical renames (see summary); weekly.test.ts:5, stats.test.ts:288 and history.test.ts:122 helper builders take 5 positional params: use an options object.

## Proposed cleanup: PR-sized chunks (order: deletions, fixes, reshaping)

C1. Delete dead code. Files: features/goal/weekly.ts + tests/features/goal/weekly.test.ts; features/tasks/clone.ts + clone.test.ts; `delayPhase` (+ its tests in machine.test.ts); `canAddBlockedSite`, `lockedSites` (+ tests); un-export `applyTransition`, `clampWorkMs`, `maxWorkMinutes`, `isFreeWorkMinutes`, `USAGE_SURFACES`, `OUTBOX_CAP`; collapse `sortSavedTasks` to return `Task[]` and update 3 callers (SavedTasks.tsx, Panel.tsx, tasks/worker.ts). Risk: low. Verify: `pnpm typecheck && pnpm lint && pnpm test`; grep each name returns nothing; re-run code-rules baseline check.

C2. Decide proPreview flag. Either delete `shared/preview.ts` flag and register stopwatch/preset handlers unconditionally, or gate both at registration (fixes B11). Needs owner decision (DESIGN doc §4 mentions?). Risk: low-medium (ships/hides feature). Verify: worker tests for both; build.

C3. Fix check-in/done consistency (B4, B6). Files: tasks/worker.ts (+ new `tasks/completion.ts` `withStepsDone`, `clearCheckIn`). Behaviour change: empty-step task not auto-done on checkin; markDone clears check-in. Tests first (tdd). Risk: low. Verify: tasks/worker.test.ts new cases.

C4. Make timer transitions crash-safe (B1, B2, B5). Files: timer/worker.ts, timer/bookkeeping.ts. Fold phasePausedMs/justFiveUntil/extendOffer into the single `setLocal` of applyTransition; re-read tasks before stopAndPark write. Risk: medium (core timer). Verify: timer/worker.test.ts with simulated interruption (reject after first write), full test run, `pnpm e2e` on built extension.

C5. Isolate listener failures (B3). Files: timer/worker.ts (emitTimerEvents with try/catch per listener; document re-entrancy). Risk: low-medium. Verify: new test where first listener throws and second still runs.

C6. Usage flush visibility + shared constant (B7, B8). Files: usage/worker.ts (log/keep error state or at least stop catching non-network errors), `shared/constants` MIN_SESSION_MS used by stopwatch and bookkeeping. Risk: low.

C7. Trial expiry on failed fetch (B9). Files: plan/limits.ts nextPlanState + limits.test.ts. Risk: low-medium (billing). Verify: unit test of failed fetch after trialEndsAt.

C8. Shared day math. New `src/shared/day.ts` (startOfDay, addDays, startOfWeek); migrate stats.ts, tasks/history.ts, rangeStart/dailyFocus. Add `isPomodoro`, `UNTITLED_TASK`, single `focusMs`; taskStats uses stats' focusMs. Risk: low. Verify: stats/history tests unchanged and green (they are behavioural).

C9. Split stats.ts and tasks/history.ts by concern (rule 10): stats/summary.ts, stats/cycles.ts, stats/export-csv.ts; vaultSearch/inProgressTasks/paginate -> tasks/search.ts; `plural` -> history.ts. Update importers in entrypoints/task-history/*. Risk: low (pure moves). Verify: typecheck, tests, build.

C10. Split timer/worker.ts and bookkeeping (rules 3, 4, 5): transition.ts / just-five.ts / check-in.ts / alarms wrapper; bookkeep into four named functions with one input object (fixes max-params/complexity lint). Risk: medium; behaviour-preserving; keep existing worker tests as the safety net. Verify: all timer tests, e2e.

C11. Handler tables: registerTaskHandlers, registerStopwatchHandlers, registerTimerHandlers -> one-line registrations + named handlers; eventForCommand table; parse boundary types (plan response, preset name, `CommandResult` data types) removing the `as` casts. Risk: low-medium. Verify: full tests, typecheck.

C12. Rename sweep for lint (id-length, id-denylist, max-params) in src of scope, then tests; lower baselines with `node scripts/check-code-rules.mjs --update-baseline` when `as unknown as`/sleep removed (enforcement.test.ts, usage/worker.test.ts). Add `tests/fixtures` builders and replace duplicated setup in timer/tasks/plan worker tests; drop tests pinning `bookkeep` internals once covered via worker tests. Risk: low; large diff, do per feature folder. Verify: `pnpm lint` warning count for scope drops to 0.
