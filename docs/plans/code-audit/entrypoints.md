# Audit: extension/src/entrypoints/**

Scope: background.ts, content/, popup/, panel/, options/, blocked/, welcome/, task-history/ (5,056 lines incl. CSS/HTML). `pnpm typecheck` is green. There are no unit tests for entrypoints (only e2e under extension/tests/e2e); that fits CLAUDE.md ("skip TDD for UI scaffolding") but means every reshaping chunk below is verified by typecheck + lint + e2e, not unit tests.

All paths are relative to extension/src/entrypoints/.

## 1. Bugs and correctness risks

| # | Where | Finding | Confidence |
|---|---|---|---|
| B1 | task-history/tasks-tab.tsx:464-469 `reopen` | `sendCommand(task/reopen).then(() => setNotice("Moved back to Your tasks."))` ignores `result.ok`. A refused or failed reopen (gated, not signed in, worker error) still tells the user it worked. `startDelete` (:446-455) likewise ignores the `task/delete` result and shows "Deleted ... Undo" regardless. | High (the code never reads the result) |
| B2 | welcome/steps.tsx:104-111 `setSite`; content/BuddyView.tsx:194,250,260; options/main.tsx:354 | `updateSettings` (shared/storage.ts:74) is a read-modify-write of the whole settings object in `storage.sync`, outside the worker queue (DESIGN §2.3 allows page-side settings writes, and says the worker reacts). `setSite` builds `next` from the `blocklist` prop, which is stale until `onChanged` re-renders. Two quick clicks on site tiles drop the first one. Dragging the buddy in one tab while changing Settings in another can overwrite the other write with an old value. The window is small. | Medium: race is real in the code, impact is rare |
| B3 | background.ts:30-32 | `setAccessLevel({TRUSTED_CONTEXTS}).catch(console.error)`. This call is what keeps `storage.local` (Supabase session, OAuth tokens) away from content scripts, an architecture rule. A failure is only logged and the worker carries on with local storage exposed to content scripts. | Medium: a swallowed error on a security invariant; I did not check whether another layer also protects it |
| B4 | background.ts:76-84 | The `ping` branch is `void (async () => sendResponse({... await getLocal("needsSignIn") ...}))()` with no catch. If `getLocal` rejects, `sendResponse` is never called and the website's message hangs/errors. The `auth/handoff` branch is safe because `dispatch` catches handler errors (worker/controller.ts:66-70). | Low |
| B5 | welcome/steps.tsx:138-147 `allowAndContinue` | `try { await permissions.request } finally { setBusy(false) }` has no `catch`. A rejection becomes an unhandled promise (`void allowAndContinue()`), and `onNext()` is skipped, so the user stays on the step with no message. | Low-medium |
| B6 | options/main.tsx:452-454, 468-471; welcome/steps.tsx:138 | `browser.permissions.request/remove` calls are `void`-ed with no rejection handling. The "all sites" toggle gets its truth from `useSiteAccess`, so the UI recovers, but the rejection is unhandled. | Low |
| B7 | panel/main.tsx:17, 24-31 | `window.parent.postMessage(..., "*")`. The parent is the web page, so the page receives `plover/panel-close` and `plover/panel-height` (a height leak and a spoofable message name). The content script correctly checks `e.source === frameWindow` (panel-dismiss.ts:15-40), so there is no escalation. A non-secret leak of the panel's rendered height. | Low |
| B8 | task-history/main.tsx:23-30 `download` | `URL.revokeObjectURL(url)` runs synchronously right after `a.click()`. Chromium usually completes the download, but the safe form defers revocation. | Low |

No missing `await` found in the worker command path. `dispatch` is always used via `.then(sendResponse)` with `return true`, and a rejection cannot escape because `run` try/catches the handler. `registerX()` calls are synchronous at top level of `defineBackground`, so listeners exist when the worker wakes (correct for MV3).

## 2. Architecture rule violations

None that break a hard rule.
- Content script holds no secrets and imports no worker modules. It sends only commands in `CONTENT_SCRIPT_COMMANDS` (`buddy/dragHintSeen`, `task/startRecent`, `timer/pause`, `timer/resume`; BuddyView.tsx:122,218,311,326). OK.
- No entrypoint imports `worker.ts` or `src/worker/*` (only background.ts, which is allowed).
- Content script reads `location.href` / `location.hostname` of its own page (BuddyView.tsx:63,223). This is the only page-derived value; DESIGN §2.3 and §4 use it for hide-per-site. OK, but note it to keep the "reads nothing from the page" wording precise.
- Page-side writes: only `updateSettings` (BuddyView.tsx:194,250,260; options/main.tsx:354; welcome/steps.tsx:110). DESIGN §2.3 line 93 lists exactly this exception. See B2 for the race it carries. Note the content script writes `storage.sync` directly, which line 86 of DESIGN says it only reads ("reads its own settings"); the DESIGN text should say it also writes `buddyCorner`, `hiddenSites`, `hideEverywhere`.
- Surface to watch: `panel.html` and `blocked.html` are web-accessible to `<all_urls>` (manifest.config.ts:24-33). A page can frame them. `use_dynamic_url` limits discovery. Low (clickjacking only); not changed by this audit.

## 3. Dead code and stale flags

- `shared/preview.ts` `proPreview` (read by options/main.tsx:433, Panel.tsx, preset/worker.ts, stopwatch/worker.ts) is `WXT_PRO_PREVIEW === "true" || MODE === "test"`. Production code branches on test mode, and Presets (options/Presets.tsx) + the stopwatch are unreachable in a store build. Decide: ship (remove flag) or delete Presets/stopwatch. Needs an owner decision (ROADMAP.md / DESIGN mention it).
- blocked/main.tsx:47 `const placement: BuddyPlacement = "stand"` exists only to feed one prop, and imports a type for it. Inline `placement="stand"`.
- options/main.tsx:115-150 local `Toggle` duplicates `ui/components/ToggleRow.tsx` (identical except the extra `settings-row` class).
- task-history/stats-tab.tsx:34-36 local `plural` duplicates `features/tasks/parking.ts:6 plural` (tasks-tab.tsx and main.tsx already import the parking one).
- task-history/stats-tab.tsx:326-342 inlines the `Segmented` radiogroup markup that `ui/components/Segmented.tsx` already renders (options uses the component).
- `reducedMotion` is defined twice: welcome/main.tsx:26 and welcome/steps.tsx:218.
- `FLOOR_Y = 24 + 160` is defined twice: blocked/main.tsx:38 and welcome/main.tsx:22.
- welcome/steps.tsx:60-71 `SITE_NAMES` and `BLOCK_CHOICES` (`...["netflix.com","twitch.tv"].filter(...)`) overlap `STARTER_SITES` (blocking/domains.ts:53) and the `LOGOS` table in welcome/site-logos.tsx. Three tables keyed by the same eight domains.
- welcome/steps.tsx:263 `timers.push(setTimeout(() => setPhase("wait"), 0))` resets a phase that is already `"wait"` on first run; it is only needed for the "Show me again" re-run. Fold into the `run` handler.
- Verified used (not dead): `layout.ts` constants, `PanelFrame.frameElement/frameWindow`, `PlayerTime`, `useSyncedSettings`. No unused exports found by grep across extension/.

## 4. Duplicated logic

- **Numeric stepper**: blocked/PeekDialog.tsx:207-279 and options/main.tsx:45-113 both implement draft string state, `replace(/\D/g, "")`, commit on blur, Enter-to-blur, ArrowUp/Down, `clampInput`, disabled at bounds. One `ui/components/NumberStepper.tsx` (value, min, max, onChange, label) serves both. PeekDialog also re-derives `clamp` (:207) that `clampInput` already provides.
- **Task meta line**: tasks-tab.tsx `TaskCard` (:328-341) and `InProgressCard` (:382-390) both build `"{n} of {steps} · blocks · ..."`, both hold `open` state, and both render the same `StepsToggle` + `StepsList`. Extract `stepsSummary(task, blocks)` and a shared `StepsDisclosure`.
- **Confirm-then-focus** pattern: blocked/main.tsx:65-76 and task-history/main.tsx:37-49 are the same "focus Cancel when confirm opens, focus trigger when it closes" effect. One `useConfirmFocus(confirming)` hook.
- **Cards for tabs**: task-history/main.tsx:62-70 `onTabKeyDown` repeats logic that `ui/tab-keys.ts` partly owns; Panel's NavBar does the same. Check whether a `useTabKeys` exists before adding.
- **Special case vs rule**: options/main.tsx:386 special-cases `key === "workMinutes" && !isPaid(plan)` inside the `NUMBER_FIELDS.map`. Better: give the work-minutes field its own row component, keep the map for the four plain steppers.

## 5. Code-style violations

Lint: 110 warnings in scope (single-letter `id-length` 62, `max-lines-per-function` 24, `complexity` 7, `id-denylist` 2 (`res`), `max-lines` 3, `max-nested-callbacks` 1). Per file:

| File | Warnings | Main ones |
|---|---|---|
| options/main.tsx (650 lines) | 15 | `Options` 309 lines / complexity 12, `PlanSection` 71, `Stepper` 69, file over 400, 10 short names |
| task-history/stats-tab.tsx (414) | 20 | `DayChart` 184 lines / complexity 13, `StatsTab` 126, `CycleCard` 54, file over 400, 15 short names |
| welcome/steps.tsx (459) | 16 | `BlockStep` 130, `PinStep` and `flyInto` long, file over 400, nested callbacks, 11 short names |
| content/BuddyView.tsx (349) | 13 | `BuddyView` 268 lines / complexity 32, 11 short names (`e`, `s`, `p`, `r`) |
| tasks-tab.tsx (307) | 10 | `TasksTab` 135 / complexity 11, `TaskCard` 57, `InProgressCard` 46 |
| PeekDialog.tsx | 9 | `PeekButton` 122, `res`, `e`, `m`, `n` |
| task-history/main.tsx | 7 | `History` 207 lines |
| welcome/main.tsx | 7 | `Welcome` 177, the layout effect (:117-186) 70 lines / complexity 11 |
| Presets.tsx | 5 | `Presets` 109, map callback 54, `name` shadowed (state at :12 and destructured at :54), `c` |
| background.ts | 3 | the `defineBackground` callback 70 lines, `e` x2 |
| blocked/main.tsx | 2 | `Blocked` 113 / complexity 17 |
| panel-frame.ts, use-synced-settings.ts, panel/main.tsx | 1 each | `createPanelFrame` 84 lines; `s`; `e` |

Rule-by-rule beyond lint:
- **Rule 3/4 (one concern, one level)**: `BuddyView` mixes drag state machine (:82-89,161-215), panel-frame sync (:108-112), message listeners (:125-153), attention tracking (:99-106) and 130 lines of JSX. Split into `useDrag`, `usePanelDismiss`, `useAttentionPanel` hooks plus `Menu`/`Player` subcomponents. `background.ts` is not a table of contents: the `onInstalled`, `onMessage` and `onMessageExternal` bodies are inline. Move them to named functions (`handleInstalled`, `handleMessage`, `handleExternalMessage`) in `worker/` or beside it, so the entrypoint reads "register handlers; register listeners".
- **Rule 8 (platform calls in named functions)**: `browser.tabs.create({url:"chrome://extensions/shortcuts"})` (options/main.tsx:581), `browser.permissions.request/remove` inline in JSX (:453,469; steps.tsx:138), `browser.commands.getAll` in `useShortcut` (fine, it is named), `browser.tabs.getCurrent/remove` in blocked `leave` (fine). Move the first three into `features/site-access` / a `shared/` helper (`requestAllSites`, `openShortcutSettings`).
- **Rule 6 (parse at the boundary)**: panel-dismiss.ts `data as {type?: unknown}` casts exist inside a type guard (fine). `welcome/main.tsx:99` `old.cloneNode(true) as HTMLElement` is DOM, not external data. `sendCommand` (shared/messages.ts:62) casts `sendMessage` result `as CommandResult | undefined`; out of scope but it is the one boundary cast reached by every page.
- **Rule 7 (nesting)**: welcome/steps.tsx `PinStep` effect (:297-344) is 4+ levels (effect -> later -> then -> loop -> later). Extract the timeline into a `playPinDemo(buddy, puzzle, setPhase)` function that returns a cancel.
- **Rule 5 (top-down files)**: options/main.tsx defines `Stepper`, `Toggle`, `Section`, constants, hooks, `PlanSection` before `Options`, which is last; the entry component should be on top. Same in welcome/steps.tsx (`flyInto`, SVG consts before `PinStep`).
- **Rule 9/10 (folders, file size)**: three files over 400 lines. Splits: options/main.tsx -> `options/sections/{Focus,Blocking,Appears,Calendar,Appearance,Shortcut,Plan,Account}.tsx` + `options/Stepper.tsx` + `options/main.tsx` (~60 lines). stats-tab.tsx -> `stats/DayChart.tsx`, `stats/CycleCard.tsx`, `stats/StatsTab.tsx`. steps.tsx -> `welcome/SignInStep.tsx`, `BlockStep.tsx`, `pin/{PinStep,fly-into,pin-icons}.tsx`. welcome/ and task-history/ each have 5-6 non-css files; folder grouping is optional after the splits.
- **Rule 11 (constants)**: `FLOOR_Y` magic sums (`24 + 160`); content/panel-frame.ts:11 `PANEL_WIDTH = 320` is fine; `"12px"`, `"0 4px 24px ..."` in panel-frame.ts:44-62 are style values that belong in a named `PANEL_STYLE` constant or CSS; `plover/panel-*` are named. `DRAG_THRESHOLD`, `UNDO_MS` are named (good).
- **Rule 12 (comments)**: only 2 comments in scope (blocked/main.tsx:25 explains a real why, keep). No narration to delete. OK.
- **Rule 1 (names)**: single-letter names listed above (`e`, `s`, `n`, `m`, `d`, `c`, `p`, `r`, `a`, `b`, `i`, `t`, `res`, `e` in catch at background.ts:33,49). Mechanical rename. In welcome/steps.tsx `at`, `x`, `y`, `s`, `r0`, `r1` in `flyInto` should be `fromRect`, `toRect`, `scale`, `deltaX`, `deltaY`.
- **Principles 5 (data shape)**: `BuddyView` keeps `panelState {open, auto}`, `drag`, `start` ref `{x,y,dx,dy,moved}`, `suppressClick` ref, `hintShown`+`prevOpen` (render-time state sync, :116-120). The drag lifecycle (idle / pressed / dragging) is a state machine held in 3 refs and 1 state; model as one `DragState` union in a pure `features/buddy/drag.ts` and unit-test it.
- **Principle 14 / tests**: no unit tests cover `entrypoints/`. Pure logic inside them that deserves tests once extracted: drag threshold / click suppression, `stepsSummary`, `NumberStepper` key handling, cycle-strip proportions.

## 6. Tests

No test file imports from `entrypoints/`. The e2e specs (`tests/e2e/phase1.spec.ts`, `popup-flow.spec.ts`, `popup-no-scroll.spec.ts`) cover the popup, not History, Welcome, Settings or blocked-page flows. `tests/ui/` only has `block-limit.test.tsx`. Baseline-tracked casts and real-clock sleeps live in worker/feature tests, not in scope.

## Proposed cleanup: PR-sized chunks

Order: deletions -> bug fixes -> reshaping. Every chunk must pass `pnpm typecheck && pnpm lint && pnpm test`; UI chunks also `pnpm build && pnpm e2e`. Add the `no-design-change` label for pure refactors.

### Deletions / dedupe (low risk)
1. **Use the shared `ToggleRow`, `Segmented`, `plural`.** Files: options/main.tsx (delete `Toggle` :115-150; add optional `className` prop to `ToggleRow` or wrap with `settings-row`), task-history/stats-tab.tsx (delete :34-36 `plural`, import from `features/tasks/parking`; replace :326-342 with `<Segmented name="range" label="Range" options={RANGES} value={range} onChange={...}>`). Risk: CSS class `settings-row` on the toggle; `Segmented` class names match (`segmented`, `segment`). Verify: typecheck, lint, e2e screenshot of Settings and Stats.
2. **Remove small duplicates.** blocked/main.tsx drop `placement` const and `BuddyPlacement` import; share `reducedMotion` (welcome/main.tsx and steps.tsx -> one exported function in `ui/` or `shared/`); one `FLOOR_Y`; delete the redundant `setPhase("wait")` timer in PinStep after checking the "Show me again" path resets phase. Risk: low; PinStep animation is only checked visually. Verify: lint, e2e, load welcome.html and replay "Show me again".
3. **Decide the `proPreview` flag.** Needs owner decision. If delete: remove `Presets.tsx`, `features/preset/*`, stopwatch worker/UI, `preview.ts`, and the `MODE === "test"` branch; if ship: remove the flag. Also drop the three e2e references. Risk: medium (feature removal); verify: full test suite, grep for `proPreview`, DESIGN update.

### Bug fixes
4. **History action results (B1).** tasks-tab.tsx `reopen`/`startDelete`: read `result.ok`; on failure `setNotice(result.error)` and do not show "Deleted ... Undo". Add a unit test with a stubbed `sendCommand`. Risk: low.
5. **Settings write race (B2).** Either route settings writes through one worker command `settings/update` (the right fix: single queue, `updateSettings` stays worker-only) or at minimum have `BlockStep.setSite` use a functional patch (`updateSettings` takes `(current) => patch`). Preferred fix touches `shared/storage.ts`, `features/*/worker.ts` for the new command, all `updateSettings` callers (BuddyView, Options, BlockingView, BlockStep) and DESIGN §2.3 / §4. Risk: medium; this is a design-doc change (remove the page-side-write exception). Verify: worker test for the command; manual: two quick clicks in Welcome keep both sites.
6. **Handle failures at the edges (B3-B6).** background.ts: `setAccessLevel` failure should not be swallowed silently (decide: log + surface, or retry once); wrap `ping` in try/catch; welcome/steps.tsx `allowAndContinue` add `catch` and still call `onNext()`; give `permissions.request` calls a small `requestSiteAccess(origins)` helper that catches. Risk: low. Verify: unit-test the helper with `fakeBrowser`.
7. **panel `postMessage` target and download revoke (B7, B8).** Leave `"*"` if the page origin is unknowable (document why in a one-line comment) or send only after `ancestorOrigins` check; defer `revokeObjectURL` with `setTimeout`. Risk: low.

### Reshaping / renames
8. **Rename short identifiers (mechanical).** All 62 `id-length` + 2 `id-denylist` warnings in scope, file by file (also `e`/`err` in catch). Behaviour-preserving; Haiku-suitable. Verify: lint warnings for those rules in entrypoints reach 0; typecheck.
9. **Extract `NumberStepper`.** New `ui/components/NumberStepper.tsx` used by options `Stepper` and `PeekButton`; delete PeekDialog's `clamp`. Add unit tests (type digits, blur clamps, arrows, Enter, bounds). Verify: tests + e2e of Settings and the blocked page dialog.
10. **Split `background.ts`.** Move listener bodies to named functions; the default export becomes ~15 lines. Verify: existing worker tests + `pnpm build` + load unpacked and check install/update/external ping.
11. **Split `options/main.tsx` into `options/sections/*` + `Stepper`.** Entry component first in file. Remove the `workMinutes` special case from the map. Verify: lint (`max-lines`, `max-lines-per-function` for these files go to 0 except large JSX), e2e of each section hash (`#blocking`, `#blocked-sites`).
12. **Split `task-history/stats-tab.tsx` and tasks-tab.** `stats/DayChart.tsx` (extract `useDaySelection` hook for selected index + keyboard map), `CycleCard.tsx`, `StatsTab.tsx`; in tasks-tab extract `stepsSummary` + `StepsDisclosure` and share between the two cards. Verify: tests for `stepsSummary` and a render test of `DayChart` key handling.
13. **Decompose `BuddyView`.** Pure `features/buddy/drag.ts` (state machine: press, move past threshold, release, cancel, click suppression) with unit tests; hooks `useDrag`, `usePanelDismiss(open, hostEl, panel)`, `useAttentionPanel(snap)`; JSX split into `PlayerMenu` and `Player`. Risk: medium (pointer capture, click-after-drag suppression). Verify: unit tests for the drag machine + manual drag/click on a real page, keyboard Enter/Space on the face (detail === 0 path), fullscreen hide.
14. **Split `welcome/steps.tsx` and `welcome/main.tsx` animation.** `BlockStep`, `SignInStep`, `pin/PinStep.tsx`, `pin/fly-into.ts` (with `playPinDemo` returning cancel); move the slide/height animation layout effect (main.tsx:117-199) into `useStepTransition`. Consolidate `SITE_NAMES`/`BLOCK_CHOICES`/`STARTER_SITES`/`LOGOS` into one `features/blocking/site-catalog.ts`. Risk: medium (animations). Verify: load welcome.html in light/dark and with reduced motion; step through all 3 steps forward/back.
15. **Smaller long functions.** `createPanelFrame` (extract `applyWrapperStyle`, `applyIframeStyle`), `Blocked` (extract `BlockedFree`, `BlockedActive`, `ConfirmEnd`), `History` (extract `ClearHistoryConfirm`, `useConfirmFocus` shared with Blocked), `Presets` (rename shadowed `name`, extract `PresetRow`), `PlanSection`. Verify: lint warnings for these functions reach 0; e2e.
16. **DESIGN.md update.** State that the content script also writes `buddyCorner`/`hiddenSites`/`hideEverywhere` to `storage.sync` (or, after chunk 5, that it sends a command). Same PR as whichever chunk changes it.

Suggested stack: 1-3, then 4-7, then 8 (own PR, big diff), then 9-16 each independent.
