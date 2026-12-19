# Audit: extension/src/ui/** (components, hooks, bird)

Read-only audit. Scope: 20 components, 5 hooks, 4 bird files, tab-keys.ts, theme.ts. Confidence is marked per finding.
Tests that cover scope: `tests/ui/block-limit.test.tsx` (static render of BlockList) and `tests/ui/bird/motion.test.ts`. Nothing else in ui/ has a test.

## 1. Bugs and correctness risks

| # | file:line | Finding | Confidence |
|---|-----------|---------|-----------|
| B1 | `components/TaskBreakdown.tsx:155-171` (`start`) | The page runs three separate commands in sequence: `task/save`, then `task/setActive`, then `timer/start`. Each is a separate trip through the worker queue, so they are not atomic. If `setActive` or `timer/start` fails, or the worker is killed between them, the task is saved but not active and no timer runs. The notice shows the error but nothing rolls back. Retrying "Start timer" builds a new task with a new `newKey()` id, so the first one stays in the list as a duplicate. Move this into one worker command (for example `task/startNew`). Violates engineering-principles 11 and 12 in spirit: the page orchestrates a multi-step mutation. | High that it is non-atomic; medium on real-world frequency |
| B2 | `components/Panel.tsx:178-184` (`undoToast`) and `:187-196` (`markDone`, `deleteTask`) | Every command result is dropped (`void sendCommand(...)`). `undoToast` announces "Restored ..." and switches view before the command has run, and never reports a failure. `markDone` and `deleteTask` show "Done" / "Deleted" toasts before the worker confirms. 19 `void sendCommand` calls in ui/ ignore `{ ok: false }` (Panel x6, TimerControls x4, CalendarNext x2, ActiveSteps, CheckIn x2, BlockingView, AllSitesBanner, StopwatchControls via `run` which does show errors). These are swallowed errors. | High |
| B3 | `hooks/useExtensionState.ts:29-37` | `Promise.all([getSettings(), loadLocalState()]).then(...)` has no `.catch`. A storage rejection leaves `ready` false for ever, so Panel renders an empty `<div>` (`Panel.tsx:150`) and the Options and blocked pages stay blank. Also `browser.storage.onChanged.addListener(refresh)` does not filter by area or key, so any write (including `storage.session` or unrelated keys) re-reads all of settings and local state. | Medium (catch), high (no filter) |
| B4 | `components/SiteAccess.tsx:37-40`, `:17-32` | `browser.permissions.request(...).then(setGranted)` has no `.catch` and no `alive` guard. The effect's async IIFE has no `try/catch`: if `tabs.query` or `permissions.contains` rejects, it is an unhandled rejection. `BlockingView.tsx:29-36` does catch the same `tabs.query`. The two pieces of code that read the active tab handle errors differently. | Medium |
| B5 | `hooks/useBuddySnapshot.ts:30` | `setSnap(msg as BuddySnapshot)` casts port data with no parse (code-style 6, engineering-principles 6). This hook runs in the content script, so a malformed worker message is trusted. | High (it is a cast on a runtime message) |
| B6 | `components/SignIn.tsx:61` | `result.data as { confirmEmail?: boolean } \| undefined` casts external data. `CommandResult.data` is `unknown`, so it needs a named parse or a typed result for `auth/password`. | High |
| B7 | `components/SignIn.tsx:56-60` | The catch converts a thrown error into a result, but `sendCommand` already never throws (`shared/messages.ts:60-68` catches everything). The try/catch/finally is unreachable error handling for an impossible state. Same in `TaskBreakdown`: no catch (correct). Inconsistent. | High |
| B8 | `bird/renderer.ts:150-155` (`draw`) | `squashAt = -9e9`, and `sinceSquash: (now - squashAt)/1000` is about 9e9 s before the first poke. `birdFrame` guards with `js > 0 && js < 1.6`, so it works, but the sentinel is a magic number (rule 11). Low risk. | Low |
| B9 | `components/Panel.tsx:226-232` (`toggleFocus`) | Reads `Date.now()` twice and ignores the `now` already in state, so the conflict window can differ from what the UI shows by up to 1 s. `SavedTasks.tryResume` uses the `now` prop. `TaskBreakdown.start` shadows the `now` prop with `const now = Date.now()` (`:158`). Three different clocks for the same check. | Medium (inconsistency, low impact) |
| B10 | `components/Buddy.tsx:51-67` | `startOrNull` swallows every throw from `startBird` and returns null with no log, so shader compile errors silently become the PNG fallback. That is a reasonable fallback but nothing records why. `startBird` itself leaks the GL program/buffer on a throw between `createProgram` and `useProgram` (compile throws after the first shader is attached). Low impact (one-off). | Low |

## 2. Architecture rule violations

- **A1. Content script bundles a UI component file for one helper.** `entrypoints/content/PlayerTime.tsx:4` imports `formatClock` from `ui/components/TimerControls.tsx`. That file also imports `sendCommand`, `features/timer/machine` and `features/timer/progress`, so a pure formatter drags the timer component into the content script bundle. `entrypoints/blocked/main.tsx:6` and `ui/components/SavedTasks.tsx:9` do the same. `formatClock` belongs in `features/timer/` (or `shared/`). Not a secrets leak. It breaks "folders group by purpose" and "something used by two folders moves to a shared folder" (code-style 10). Confidence high.
- **A2. UI writes settings directly.** `components/BlockingView.tsx:62` calls `updateSettings` from `@/shared/storage` (page-side write to `storage.sync`). DESIGN §2.3 rule 1 allows "settings via `updateSettings`" and §9 lists moving content-script settings writes behind commands as planned, so this is documented, not a new violation. Note for the cleanup: if that planned change lands, this call moves with it. Not in scope to fix now.
- **A3. No worker imports from ui/.** I grepped `src/ui` for `@/worker` and `features/*/worker`: none. The ESLint `no-restricted-imports` block in `eslint.config.js:41-64` covers ui/. `ui/` imports `@/features/*` pure modules only. No secrets reachable (`ui/` touches no token, session or Supabase client; `SignIn` sends `auth/password` as a command).
- **A4. Platform calls inside components** (code-style 8, engineering-principles 8): `browser.tabs.query` (`SiteAccess.tsx:21`, `BlockingView.tsx:29`), `browser.permissions.contains/request` (`SiteAccess.tsx:27,39`, `AllSitesBanner.tsx:25`), `browser.tabs.create` (`SignIn.tsx:158`, `NavBar.tsx:73`, `UpgradeNote.tsx:17`), `browser.runtime.openOptionsPage` (`NavBar.tsx:87`), `browser.runtime.getURL` (`Buddy.tsx:89`), `document.getElementById(...).focus()` in several. These sit inline in the component and event handlers. Move to small named functions (`getActiveTabUrl`, `requestSiteAccess`, `openExtensionPage`) in a `ui/platform.ts` or `features/site-access/`. Two components query the active tab separately: one function.

## 3. Dead code and unnecessary exports

Verified by grep across `extension/` (src, tests, entrypoints):

- `components/Toast.tsx:3` `export const TOAST_MS`: no importer outside the file. Unexport.
- `components/NavBar.tsx:9` `export const VIEWS`: only used inside NavBar. Unexport.
- `bird/renderer.ts:5` `BirdOptions`, `bird/motion.ts` `BirdFrameInput`, `BirdFrame`, `bird/params.ts` `BirdGeometry`: exported types only referenced inside their own files. Low value, optional.
- `hooks/useExtensionState.ts:12` `ExtensionState` interface: exported, no outside importer.
- `hooks/useSiteAccess.ts`: both `useAllSitesAccess` and `useSiteAccess` are used. Keep. Filename vs exports is fine.
- **Shader uniforms never read by the shader:** `renderer.ts` sets `T` (:`ctx.uniform1f(u.T, t)`), `HAPPY` (`f.happy`), `CUPE` (`P.cupEdge`). In `shader.ts` they appear only in the uniform declaration lines (lines 6, 10), never in the expressions. `motion.ts` also computes `happy` only to feed that unused uniform, and `P.cupEdge` is a dead tunable. Confidence high (grep of every `\bT\b`, `\bHAPPY\b`, `\bCUPE\b` token in `shader.ts` gives only the declaration).
- **Uniforms pinned to 0:** `ctx.uniform1f(u.TS, 0)` and `ctx.uniform1f(u.BOIL, 0)` in `draw`. In the shader `TS` and `BOIL` only appear in `wob`/`uv` at lines 190-191 (`wob*1.3*LINEW*BOIL` is always 0). The wobble noise is dead code in the fragment shader. Both can be deleted along with the two uniform names.
- **Feature switched off in params:** `chestOn: 0`, `chestN: 0` in `params.ts:93-94` mean the whole `if(CHESTON>.5&&...)` block in `shader.ts:269-290` never runs, and `CHEST`, `CHESTS`, `CHESTON`, `chestY/chestGap/chestLen/chestSpan` are dead tuning values. `P.supersample = 0`, `P.autoCenter = 1`, `P.peekAnchor = 1`, `P.hatch = 1` are constant, so the branches in `renderer.ts:170-172` (`P.supersample > 0 ? ...`), `motion.ts` (`P.autoCenter ?`, `P.peekAnchor &&`) and `renderer.ts` HATCH are flags that are never anything but one value. The whole `BIRD_PARAMS` object is a tuning panel left in the product (147 lines, ~90 knobs), imported only by renderer, motion and `tests/ui/bird/motion.test.ts`. The knobs that are always constant should be inlined or removed. Confidence high for chest (value 0 in source), medium for the others (no runtime override found: `grep BIRD_PARAMS` shows no writers).
- **Flag:** `proPreview` (`shared/preview.ts`, `WXT_PRO_PREVIEW === "true" || MODE === "test"`) gates the stopwatch UI in `Panel.tsx:141-143, 311, 496`. If the flag is off in the store build, `StopwatchControls.tsx`, `showWatch`, `watchMode` and the `Segmented` timer-mode switch are dead in production. They are alive in tests only. Decision for the owner: ship it or delete it. Not deleting without a decision.
- `Panel.tsx:497` class `plover-preview` and `Segmented.css` are tied to that flag.
- **CSS size:** `Panel.css` is 879 lines and `base.css` 723 lines. I did not audit unused selectors. A per-class grep of Panel.css against tsx would be a separate chunk.

## 4. Duplicated logic and special cases

- **D1. Calendar-conflict check, three copies.** `Panel.toggleFocus` (`:226-235`), `SavedTasks.tryResume` (`:48-53`), `TaskBreakdown.start` (`:157-165`) all compute `conflictDuring(events, now, now + minutes*60_000)`, then set a conflict state, then render `ConflictOffer`. One hook `useConflictCheck(events, minutes)` or a function `blockConflict(events, now, durationMs)` in `features/calendar/events.ts`.
- **D2. Tablist keyboard handling, two copies.** `SignIn.tsx:75-83` and `NavBar.tsx:28-38` both call `tabKeyTarget`, preventDefault, select, then focus. SignIn finds the tab via `e.currentTarget.parentElement?.children[next] as HTMLElement` (an `as` cast); NavBar uses `document.getElementById`. One `<TabList>` or `useRovingTabs` would remove both and the cast.
- **D3. Ref-map callback**: the `ref={(el) => { if (el) map.set(k, el); else map.delete(k); }}` pattern is repeated in `SavedTasks.tsx:106-109`, `BlockList.tsx:135-138`, `TaskBreakdown.tsx:196-199`. One `registerRef(map, key)` helper.
- **D4. Busy / notice / run-a-command pattern** in `SignIn.run`, `StopwatchControls.run`, `SavedTasks.resume`, `TaskBreakdown.start/addToList`: each sets busy, clears notice, awaits `sendCommand`, writes error. One `useCommand()` hook returning `{ run, busy, error }` would also fix B2 for places that adopt it.
- **D5. "Hidden below the fold" measure.** `ActiveSteps.tsx:45-51` (`measure`) and `:58-67` (`showNext`) both recompute `edge` and filter `list.children` with the same `offsetTop + offsetHeight > edge` test. One `hiddenSteps(list)` function.
- **D6. Floor SVG.** The `<svg className="plover-floor" viewBox="0 0 360 1400" ...><path d={floorPath(y)} /></svg>` appears in `Room.tsx:23-30` and `Panel.tsx:499-507`. Panel imports only `floorPath` from Room and re-inlines the markup. Extract `<Floor y />`.
- **D7. "Block sites now" toggle** appears in `Panel.tsx:259-267` and `BlockingView.tsx:42-48` with the same `blocking/set` command.
- **D8. Special case that should be a rule: `floorY`** (`Panel.tsx:467-478`) is a nested ternary of magic numbers (130, 92, 42, 44, 56) keyed on view, idle and surface. A named lookup table `FLOOR_Y[surface][state]` would say what each is.
- **D9. Panel focus bookkeeping.** Panel carries `focusTarget`, `focusTick`, `requestFocus`, `announce`, `say`, `note`, `noteTimer` (about 60 lines) to do "announce text and focus an element once it exists". That is a hook (`useAnnouncer`) of its own.

## 5. Code-style violations (by rule)

Lint-warning summary per file (from `lint-warnings.txt`, scope = src/ui; counts are warnings):

| File | Warnings | Main ones |
|------|----------|-----------|
| `components/Panel.tsx` | 6 | `Panel` 448 lines and complexity 81; file 498 lines (limit 400); `n`, `t` names |
| `components/TaskBreakdown.tsx` | ~27 | `TaskBreakdown` 269 lines; 22 single-letter names (`e`, `i`, `s`, `j`, `a`, `b`, `t`) |
| `components/SavedTasks.tsx` | 8 | `SavedTasks` 169 lines; inner map arrow 109 lines; `res` x3; `s`, `e` |
| `components/BlockList.tsx` | 9 | `BlockList` 198 lines, complexity 13; `i`, `x`, `d`, `e` |
| `components/TimerControls.tsx` | 6 | `TimerControls` 149 lines, complexity 25; `m`, `s`, `n` |
| `components/SignIn.tsx` | 8 | `SignIn` 131 lines; `e` x5, `m` |
| `bird/renderer.ts` | 14 | `startBird` 203 lines; `draw` 142 lines, complexity 12; `P`, `G`, `h`, `s`, `u`, `n`, `t`, `w`, `f` |
| `bird/motion.ts` | 5 | `birdFrame` 63 lines, complexity 25; `P`, `c`, `G` |
| `bird/params.ts` | 1 | `P` |
| `components/NavBar.tsx` | 4 | `NavBar` 79 lines; `e`, `v` |
| `components/StopwatchControls.tsx` | 4 | `StopwatchControls` 76 lines; `t`, `e` |
| `components/ActiveSteps.tsx` | 7 | `onKeyDown` complexity 13; `ActiveSteps` 105 lines; `e`, `i`, `b`, `s` |
| `components/CheckIn.tsx` | 5 | `CheckIn` 62 lines; `s`, `o` |
| `components/Toast.tsx` | 3 | `Toast` 61 lines; `t`, `e` |
| `components/Buddy.tsx`, `BlockingView.tsx`, `CalendarNext.tsx`, `SiteAccess.tsx`, `Segmented.tsx`, `Room.tsx` | 1-3 each | one long function and/or `e`, `r`, `o`, `y` |
| `hooks/useExtensionState.ts`, `useScrollEdges.ts`, `useTimerAnnouncement.ts` | 4 | `s`, `l`, `e`; one complexity 11 |

Rule by rule, beyond what lint covers:

- **Rule 1 (names):** `ctx` alias of `gl`, `pr`, `loc`, `u`, `G`, `P`, `sq`, `br`, `brLag`, `sw`, `swLag`, `bl`, `ro` (`useScrollEdges`), `dpr0`, `small2`, `ss`, `hB`, `dprB` (`renderer.ts`, `motion.ts`), `cur` (`TaskBreakdown`), `nav` (`ActiveSteps.tsx:19`), `opts` (`renderer.ts:125`). `renderer.ts:101` `webgl()` is a noun, should be a verb (`getWebglContext`). Booleans: `full`, `idle`, `alive`, `live`, `notice` (a boolean in `BlockList.tsx:34`, a string everywhere else), `paused`, `arrived`, `ready` should read as questions (`isFull`, `isIdle`, `hasNotice`).
- **Rule 2 (name the chain):** `Panel.tsx:366-369` (`showHistory`) inlines `!local.needsSignIn && (local.sessions.length > 0 || local.tasks.some(...))`; `Panel.tsx:141-143` (`showWatch`), `:154-160` (`signedOutIdle`, `titledTask`).
- **Rule 3 (one concern):** `Panel` (448 lines, complexity 81, about 12 useState/useRef, 6 effects): state wiring, toast, announcer, focus manager, three views and layout in one function. `TaskBreakdown` (269): draft-step editing, save, start, conflict check, keyboard handling. `SavedTasks` (169). `BlockList` (198). `startBird` (203): GL setup, uniform upload, loop, handle.
- **Rule 4 (one level):** `renderer.draw` mixes frame timing, DPR math, 90 `uniform*` calls and clear/draw. `TaskBreakdown.start` mixes conflict check, task building and three sequential commands.
- **Rule 5 (top to bottom):** `SavedTasks.tsx` defines `StepRing` and its constants at the bottom (fine, helpers below). `TimerControls.tsx` has helpers above the component (reverse order). `Panel.tsx` has `eyebrowFor` above `Panel`.
- **Rule 6 (validation as a step):** `useBuddySnapshot` and `SignIn` casts (B5, B6). `SignIn.tsx:85` `tabs?.[next ?? 0] as HTMLElement | undefined`.
- **Rule 7 (nesting):** `renderer.ts` `UNIFORMS` is a flat 69-name list; fine. `SavedTasks` has `open.map` > `div` > `onKeyDown` > conditions (about 4 levels). `Panel` nested ternaries at `:322-352` (`showWatch ? ... : idle ? ... : ...`), `:431-445` (content), `:467-478` (floorY).
- **Rule 9/10 (folders and file size):** `components/` has 29 files (13 `.tsx` views, 3 css, small primitives) and mixes layout (`Room`, `InkFilter`, `NavBar`), primitives (`Icon`, `Segmented`, `ToggleRow`, `Progress`, `EmptyState`, `Toast`), and feature views (`SavedTasks`, `TaskBreakdown`, `TimerControls`, `CheckIn`, `BlockList`, `BlockingView`, `CalendarNext`, `SiteAccess`, `SignIn`). Group into `components/primitives/`, `components/tasks/`, `components/timer/`, `components/blocking/`. `Panel.tsx` is 525 lines (limit about 400) and `renderer.ts` is 333, `shader.ts` 317 (GLSL string, allowed as data), `Panel.css` 879, `base.css` 723.
- **Rule 11 (constants):** `PIXEL_BUDGET = 140000`, `FPS`, `POKE_COOLDOWN_MS` are named (good). Unnamed: `1_000` in `useExtensionState` interval, `5000` and `100` in `Panel.tsx` (`say` and note timeout), `1.5`, `220`, `160`, `2.2`, `4.5`, `90` in `renderer.draw`, `0.7`, `0.55`, `1.7`, `3.2`, `11`, `6`, `9.5` in `birdFrame`, ring sizes (`74`, `85`, `63`, `94`) in `TimerControls`, `DASH`/`GAP` without a unit, `130/92/42/44/56` floor offsets.
- **Rule 12 (comments):** Mostly good (`ActiveSteps.tsx:76` "Not scrollIntoView: ...", `useScrollEdges.ts:15`, `Toast.tsx:17` explain why). `renderer.ts` and `shader.ts` comments inside the GLSL ("auto: as many marks ...") describe a disabled feature. No restating comments found in tsx.
- **Principle 5 (data shape):** `Panel` carries `view` state plus `surface`-derived `activeView`; `toast` shape declared inline as a type literal in `useState`, reused via `NonNullable<typeof toast>["undo"]`: name it (`ToastState`, `UndoAction`). `focusTarget` ref has an inline object type. `ConflictOffer` has `takeFocus` and `tooClose` boolean combo.
- **Principle 7 (illegal states):** `TimerControls` takes `awaitingStart`, `focusStart`, `autoFocusPause` booleans that interact; `Panel` passes `arrived && !local.transient.checkInPending`. A single `focus: "none" | "pause" | "start"` prop states it.
- **Principle 8 (pass-through wrappers):** `EmptyState` is used once (Panel tasks view). `Room` wraps `InkFilter` and a div. `useSiteAccess()` is `useAllSitesAccess() === true`. Candidate to inline; low priority.
- **Principle 14 (tests):** only 2 test files cover ui. `block-limit.test.tsx` asserts on markup strings (`html.toContain("<input")`, `'aria-label="Add x.com"'`, class names such as `plover-blocklist-locked`), so it is pinned to markup, not behaviour. `motion.test.ts` calls `birdFrame` with the live `BIRD_PARAMS` (any tuning change can fail it), loops `ts` from 0 to 40 in 0.05 steps to find amplitudes (computed from the code under test; it does not use fake timers or real sleeps, which is fine). No test for `useExtensionState`, `useTimerAnnouncement` (the most branchy hook, complexity 11), `useScrollEdges`, `tab-keys.ts` (pure, trivial to test), `Panel`, `SavedTasks`, `TaskBreakdown` (B1), `ConflictOffer`. Zero `as unknown as`, `.json()` casts or real sleeps found in ui tests; no baseline entry needed.

## 6. Proposed cleanup: PR-sized chunks

Order: deletions, bug fixes, reshaping/renames. Each chunk is green on its own (`pnpm typecheck && pnpm lint && pnpm test`).

### Chunk 1: Delete dead shader uniforms and bird knobs
- Files: `bird/renderer.ts`, `bird/shader.ts`, `bird/motion.ts`, `bird/params.ts`, `tests/ui/bird/motion.test.ts`
- Changes: remove uniforms `T`, `HAPPY`, `CUPE`, `TS`, `BOIL` (names in `UNIFORMS`, their `ctx.uniform*` calls, the declarations, and the `wob`/`BOIL` expression in `shader.ts:190-191`); remove `happy` from `BirdFrame` and `birdFrame`; remove the chest-marks block (`shader.ts:269-290`), `CHESTON/CHESTS/CHEST` and params `chestOn/chestN/chestY/chestGap/chestLen/chestSpan`; inline the always-constant `autoCenter`, `peekAnchor`, `hatch`, `supersample` branches. Update the test for `happy`.
- Risk: medium (shader). A wrong deletion changes pixels.
- Verify: `pnpm test`; `pnpm build`, then compare screenshots of the popup buddy in idle, focus and celebrate states before and after (e2e screenshots or manual). Check uniform lookup: no `getUniformLocation` returns null for a name still set.

### Chunk 2: Delete dead exports and move `formatClock`
- Files: `components/Toast.tsx` (unexport `TOAST_MS`), `components/NavBar.tsx` (unexport `VIEWS`), `hooks/useExtensionState.ts` (unexport `ExtensionState` or keep as inferred), `components/TimerControls.tsx` (remove `formatClock`), new `features/timer/format.ts`, `entrypoints/content/PlayerTime.tsx`, `entrypoints/blocked/main.tsx`, `components/SavedTasks.tsx`.
- Changes: move `formatClock` to `features/timer/format.ts` with a test; update the three importers. This stops the content script importing `TimerControls.tsx` (A1).
- Risk: low. Verify: `pnpm typecheck && pnpm lint && pnpm test`; `pnpm build` and check the content bundle no longer includes TimerControls (size or `grep sendCommand` in `.output/chrome-mv3/content-scripts`).

### Chunk 3: Decide the `proPreview` flag (owner decision)
- Files: `components/Panel.tsx`, `components/StopwatchControls.tsx`, `shared/preview.ts`, `features/stopwatch/*`, `features/preset/worker.ts`.
- Changes: if the stopwatch is not shipping, delete the stopwatch UI, `showWatch`, `watchMode` and the `Segmented` timer-mode switch from Panel. If it ships, remove the flag. Out of ui scope for the worker half: list it only.
- Risk: medium (product decision). Verify: tests, DESIGN.md update (stopwatch section).

### Chunk 4: Handle command results and storage failures (bug fixes B2, B3, B4, B7)
- Files: `components/Panel.tsx`, `hooks/useExtensionState.ts`, `components/SiteAccess.tsx`, `components/SignIn.tsx`.
- Changes: `undoToast`, `markDone`, `deleteTask` await `sendCommand` and show the error through the toast or announcer on `ok: false`; `.catch` on the load promise in `useExtensionState` and a retry or failed state instead of a blank panel; filter `onChanged` to `local` and `sync` areas; `.catch` plus `alive` guard in `SiteAccess`; drop the unreachable try/catch in `SignIn.run`.
- Risk: low. Verify: add tests for `useExtensionState` with `fakeBrowser` (rejecting `storage.sync.get`), and a Panel test that a failed `task/reopen` shows an error. Run `pnpm e2e`.

### Chunk 5: One worker command to start a new task (bug fix B1)
- Files: `components/TaskBreakdown.tsx`, `shared/messages.ts`, `features/tasks/worker.ts` (+ tests), `docs/DESIGN.md` (new command, so the design-doc check applies).
- Changes: add `task/startNew { task, endBy }` that saves, activates and starts in one queue entry; page sends one command. Delete the three-step chain.
- Risk: medium (worker, command contract). Verify: worker test that a failure leaves no half-started state; `pnpm e2e` for add-and-start flow.

### Chunk 6: Parse boundary data (B5, B6)
- Files: `hooks/useBuddySnapshot.ts`, `components/SignIn.tsx`, `features/buddy/buddy-state.ts` (add `parseBuddySnapshot`), `shared/messages.ts` (typed result for `auth/password`).
- Changes: `parseBuddySnapshot(unknown): BuddySnapshot | null`; typed `{ confirmEmail }` result. Remove both `as` casts and the `SignIn` tab-element cast (D2 later).
- Risk: low. Verify: unit tests for the parser (valid, missing field, wrong type); `pnpm test`.

### Chunk 7: Rename abbreviations (mechanical, no behaviour change)
- Files: all ui files in the lint table. Names listed in §5 rule 1.
- Changes: `e` to `event`, `i` to `index`, `s` to `step`, `t` to `task`/`timeoutId`, `res` to `result`, `P` to `params`, `G` to `geometry`, `u` to `uniforms`, `ctx` to `gl`, etc. Do it per file in one PR (sonnet-medium or haiku with a rename list). Bird math names (`sq`, `br`, `sw`) get descriptive names (`squash`, `breath`, `sway`).
- Risk: low. Verify: lint warnings for `id-length` and `id-denylist` in ui/ drop to 0; `pnpm test`; no diff in the built bundle apart from names (optional).

### Chunk 8: Split `Panel.tsx`
- Files: `components/Panel.tsx` -> `components/panel/Panel.tsx`, `NowView.tsx`, `TasksView.tsx`, `usePanelAnnouncer.ts`, `useToast.ts`, `floor-offset.ts`, `Floor.tsx`.
- Changes: extract `useAnnouncer` (D9: `say`, `announce`, `requestFocus`, focus effect), `useUndoToast` (toast + undo), `NowView`, `TasksView`; extract `<Floor y />` (D6, shared with `Room`); replace `floorY` ternary with a named table (D8); name `showHistory`, `showWatch`, `signedOutIdle` as functions. Target: no file over 250 lines, `Panel` under 40 lines.
- Risk: medium (focus and announcement behaviour). Verify: `pnpm test`; `pnpm e2e` (popup and panel flows); manual keyboard walk: Tab, Undo toast focus, check-in focus.

### Chunk 9: Shared helpers for the duplicated logic
- Files: new `ui/hooks/useCommand.ts`, `ui/hooks/useConflictCheck.ts`, `ui/components/primitives/TabList.tsx`, `ui/ref-map.ts`; edits to `SignIn`, `NavBar`, `SavedTasks`, `BlockList`, `TaskBreakdown`, `StopwatchControls`, `ActiveSteps`.
- Changes: D1 (conflict check), D2 (tablist), D3 (ref map), D4 (busy/error command hook), D5 (hidden-steps measure), D7 (block toggle). Only extract where three or more users exist (principle 2): D1, D3, D4 qualify; D2 and D5 have two each, do D2 because it removes a cast.
- Risk: medium. Verify: new unit tests for `tabKeyTarget` and `TabList` keyboard behaviour; existing tests; e2e.

### Chunk 10: Split the long components
- Files: `TaskBreakdown.tsx` (`useDraftSteps` + `StepRow` + `StartControls`), `SavedTasks.tsx` (`SavedTaskRow`, `StepRing` to own file), `BlockList.tsx` (`BlockListItem`, `AddSiteRow`), `TimerControls.tsx` (`TimerRing`, `TimerButtons`, move `pausedDashes`/`ringText` to `features/timer/ring.ts`), `ActiveSteps.tsx` (key handling to `step-keys.ts` and a lower-complexity `nextCheckboxIndex`), `CheckIn.tsx`, `Toast.tsx`, `StopwatchControls.tsx`, `CalendarNext.tsx` (`ConflictOffer` to own file).
- Risk: medium. Verify: lint `max-lines-per-function` and `complexity` warnings gone for these; tests; e2e.

### Chunk 11: Split `bird/renderer.ts`
- Files: `bird/renderer.ts` -> `bird/gl.ts` (`compileShader`, `getWebglContext`, `createProgram`), `bird/uniforms.ts` (`uploadUniforms(gl, uniforms, params, frame)`, grouped by body part: body, wings, tail, head, face, view), `bird/renderer.ts` (loop and handle). Split `birdFrame` into `blinkAt`, `squashJelly`, `lookAround`, `hopOffset`.
- Risk: medium (pixel output). Verify: `motion.test.ts` unchanged results; before/after screenshot comparison of all three moods.

### Chunk 12: Group `components/` into folders (rule 9)
- Files: all of `ui/components/**` and importers in `entrypoints/**`.
- Changes: `primitives/` (Icon, Segmented, ToggleRow, Progress, EmptyState, Toast, InkFilter, Room, Floor), `panel/` (Panel pieces, NavBar), `tasks/`, `timer/`, `blocking/`, `auth/` (SignIn), `calendar/`, `buddy/`. Pure moves with import-path edits (use `git mv`).
- Risk: low but large diff. Verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Do it last so earlier PRs do not conflict.

### Chunk 13: Tests for the untested behavior
- Files: `tests/ui/hooks/useTimerAnnouncement.test.ts`, `useExtensionState.test.ts`, `tab-keys.test.ts`, `tests/ui/components/ConflictOffer.test.tsx`, `SavedTasks.test.tsx`; replace markup-string assertions in `block-limit.test.tsx` with role/label queries (`@testing-library/react` only if already a dependency; otherwise keep `renderToStaticMarkup` and assert on roles).
- Risk: none. Verify: `pnpm test:coverage`; ui/ is not gated but should rise.

## Top findings (severity order)

1. B1: new-task start is three non-atomic page-side commands (`TaskBreakdown.tsx:155-171`).
2. B2: every `void sendCommand` ignores `{ ok: false }`; Undo says "Restored" before the command runs (`Panel.tsx:178-196`; 19 call sites).
3. B3: `useExtensionState` has no catch (blank panel forever) and refreshes on every storage change (`useExtensionState.ts:29-37`).
4. A1: content script and blocked page import `formatClock` from the `TimerControls.tsx` component file (`PlayerTime.tsx:4`, `blocked/main.tsx:6`).
5. Dead code: shader uniforms `T`, `HAPPY`, `CUPE`, `TS`, `BOIL`, the disabled chest-marks block, and constant tuning knobs in `BIRD_PARAMS`; plus the `proPreview`-gated stopwatch UI.
6. `Panel` is a 448-line, complexity-81 function in a 525-line file; `TaskBreakdown` 269, `startBird` 203, `BlockList` 198.
