# Audit: extension/tests/** and extension/*.config.ts

Read-only. No test run was done for this report; findings come from reading code and grep.

## Lint warnings in scope (summary per file)
Of the 657 lint warnings, about 287 are in scope: 263 id-length, 17 id-denylist, 4 max-params, 2 max-depth, 1 complexity.
- Worst files: tests/features/auth/worker.test.ts (19), tests/e2e/popup-no-scroll.spec.ts (18), tests/features/stats/stats.test.ts (14), tests/e2e/popup-flow.spec.ts (14), tests/features/timer/bookkeeping.test.ts (13), tests/e2e/seed.ts (12), tests/features/timer/worker.test.ts (11), tests/features/tasks/history.test.ts (11), tests/features/focus/worker.test.ts (10).
- Nearly all are `p` (Page), `r` (resolve / mapped item), `e`, `t`, `b`, `d`, `n` single-letter names.
- max-params: e2e/history.spec.ts:171 (6), features/goal/weekly.test.ts:5 (5), features/stats/stats.test.ts:288 (5), features/tasks/history.test.ts:122 (5). These are test factory helpers and should take an options object.
- seed.ts:27 `seedHistory` has complexity 16; seed.ts:44 and :63 nest 4 deep.
- wxt.config.ts:15 (`o`) and :19 (`r`) are id-length.

## Findings

### 1. Bugs and correctness risks
- tests/worker/state-port.test.ts:206, tests/features/focus/worker.test.ts:377 and tests/features/usage/worker.test.ts:36 wait on a real `setTimeout` to prove "nothing happened". `focus/worker.test.ts:377` is a negative assertion after a 20 ms sleep. It passes whether the code is right or the work was merely slow, so it is weak evidence. Confidence: high that these are real-clock waits (the baseline lists them); medium that they hide missed regressions.
- tests/features/auth/worker.test.ts:377 awaits a real `setTimeout(0)` to check that `calendar/connect` has not settled. Same weakness; it works only because the queue is mocked.
- tests/e2e/*.spec.ts has 22 `waitForTimeout` calls (list in section 6). Each is a flake or slowness risk and none is proving a time-based behaviour. Exception: wait-after-break.spec.ts:55 (2200 ms) asserts the "25:00" display does NOT tick while waiting. That is a legitimate negative check but it should poll the clock (`page.clock`) instead.
- e2e/phase1.spec.ts:10,29,71 and e2e/popup-no-scroll.spec.ts:5 branch on `process.env.WXT_PRO_PREVIEW`. The test only passes when the env var matches how the extension was built; a mismatch silently flips which tests run (`test.skip`). Confidence: high (documented in the plover-testing skill).
- tests/e2e/fixtures.ts:25-ish `prepareExtensionCopy` rewrites `host_permissions = ["<all_urls>"]` in the built manifest, so e2e runs against a different manifest than the shipped one. The permission model is only checked by tests/manifest.test.ts, which is a copy of the config (see 6).

### 2. Architecture rule violations
- None in tests. Tests do not write state outside the worker. The e2e `seed` fixture (fixtures.ts:~150) writes `chrome.storage.local` from the service worker context, which is a test-only back door. Acceptable, but it bypasses the command queue and can hide queue/ordering bugs.
- tests/features/focus/worker.test.ts:54, plan/enforcement.test.ts:66, blocking/worker.test.ts:49, site-access/worker.test.ts:56 assign `declarativeNetRequest`, `permissions`, `scripting` onto `fakeBrowser` via `as unknown as Record<string, unknown>`. This is platform stubbing in test code, not a rule violation, but see 4.

### 3. Dead code and unused things
- WXT_PRO_PREVIEW residue: src/shared/preview.ts (2 lines, no test imports it), .github/workflows/ci.yml:85, .github/workflows/e2e.yml:68, tests/e2e/phase1.spec.ts (whole file is split into preview / non-preview tests), tests/e2e/popup-no-scroll.spec.ts:5. docs/ROADMAP.md:105 already says to delete the flag. Removing it deletes branches and the `test.skip` pairs. Confidence: medium; check src usage of `preview.ts` (grep before deleting) and the #726 plan first.
- src/shared/links.ts (4 lines) and src/worker/alarms.ts (23 lines) have no direct test importing them (alarms is covered indirectly via worker tests). Not dead; coverage note only.
- tests/e2e/.screens: `shot()` (fixtures.ts:~30) is called 50 times and writes PNGs on every run, with a hard 300 ms sleep. The folder is gitignored, so the screenshots are a manual-review artifact only, not an assertion. Candidate to gate behind an env var (`PW_SCREENSHOTS`) and drop the sleep.

### 4. Duplicated logic
- `const T0 = 1_700_000_000_000;` is redeclared in 13 test files (reconcile, focus/worker, tasks/worker, plan/worker, plan/enforcement, usage/worker, blocking/worker, buddy/player, buddy/worker, timer/worker, calendar/worker; others use 1_000_000 or a parsed date). One `tests/support/clock.ts` constant removes this.
- The same browser setup is repeated in 17 files (`fakeBrowser.reset()`), plus per-file stubs for `declarativeNetRequest`, `permissions`, `scripting`, `tabs.query` cast through `as unknown as Record<string, unknown>` (5 sites: reconcile.test.ts:27, focus/worker.test.ts:54, enforcement.test.ts:66, blocking/worker.test.ts:49, site-access/worker.test.ts:56 and :60). A shared `installPlatformStubs()` that returns typed spies would remove the casts and the duplication. The reconcile.test.ts:20-45 beforeEach is a good template.
- Task / session builders are re-implemented per file with different shapes: stats.test.ts:26,37; tasks/history.test.ts:12,20; tasks/active-step.test.ts:5; tasks/parking.test.ts:20; tasks/clone.test.ts:5; tasks/worker.test.ts:29; usage/events.test.ts:15; e2e/popup-no-scroll.spec.ts:7. Move one `makeTask`/`makeSession` (with `Partial<>` overrides) into a shared support module.
- e2e: `await p.setViewportSize(...)` + `goto(popup.html)` + wait appears across popup-flow, popup-no-scroll (`open`), wait-after-break, mini-player, checkin, history. One `openPopup(context, extensionId)` fixture helper.
- manifest.test.ts:6-45 restates manifest.config.ts values verbatim (permissions, web_accessible_resources). It fails only when someone edits the config, which is its purpose (a deliberate permission-change tripwire), but the `web_accessible_resources` block is a full copy and pins structure rather than behaviour. Keep the permissions assertion; drop or reduce the rest.

### 5. Code-style violations (rule numbers from code-style.md / principles)
- Rule 1 (names): about 280 single-letter or abbreviated names (see lint summary). `p` for Page is nearly universal in e2e (popup-no-scroll.spec.ts, buddy*.spec.ts, mini-player.spec.ts, panel-height.spec.ts); `r` in `new Promise((r) => ...)` appears in fixtures.ts, state-port.test.ts:206, focus/worker.test.ts:377 and others.
- Rule 3/10 (size): tests/features/timer/worker.test.ts is 811 lines (describes: timer commands, check-in notification, check-in cleanup, check-in notification click, just 5 min, waiting after a break ...). features/calendar/worker.test.ts 565, timer/bookkeeping.test.ts 555, tasks/worker.test.ts 448, stats/stats.test.ts 439, auth/worker.test.ts 431, focus/worker.test.ts 403 are over the ~400 line mark or close. The timer/worker file already has natural split points by `describe`.
- Rule 3 (one concern): e2e/popup-no-scroll.spec.ts has an `expectNoPageScroll` helper (lines ~25-60) that mixes scroll, clipping and spacing checks in one function. e2e/fixtures.ts holds `shot`, `playerBox` geometry, server and extension fixtures in one 177-line file.
- Rule 7: seed.ts:27-75 `seedHistory` is a nested for/for/for loop with complexity 16 and depth 4.
- Rule 11 (constants): seed.ts `DAY`, `MIN`; `T0` duplicates (see 4); magic waits (300, 500, 1000, 1100, 2200 ms) with no name.
- Rule 12 / principle 21: eslint-disable comments in fixtures.ts:90,161 have a reason (fine). No restating comments found in tests.
- Principle 6/7 (`as` on external data): e2e/fixtures.ts `JSON.parse(...)` of the manifest (line ~19, untyped, then mutated), `server.address() as { port: number }`, `TITLES[n % TITLES.length] as [string, string[]]` (seed.ts ~35). wxt.config.ts:~21 `.filter(...) as typeof war`.
- `as unknown as` casts (baseline allows these today): calendar/client.test.ts:23,25,50,54 (4), state-port.test.ts:152,181,205 (3), site-access/worker.test.ts:56,60, focus/worker.test.ts:54,356, blocking/worker.test.ts:38,49, e2e/popup-flow.spec.ts:154,178, reconcile.test.ts:27, enforcement.test.ts:66, auth/worker.test.ts:325, auth/session.test.ts:33. Several exist because `vi.fn()` types and the real signature disagree; typing the mock (`vi.fn<typeof fetch>()`) removes them. blocking/worker.test.ts:38 and auth/worker.test.ts:325 deliberately pass malformed commands: use a named `invalidCommand()` helper or a `// @ts-expect-error -- reason` (note: the CI check bans ts-expect-error, so a named helper is the right answer).

### 6. Tests that pin internals, sleep, or duplicate setup
- Real-clock sleeps in unit tests (CI baseline): state-port.test.ts:206, focus/worker.test.ts:377, auth/worker.test.ts:377, usage/worker.test.ts:36. Replace with `await vi.advanceTimersByTimeAsync(0)` / awaiting `enqueue` (usage/worker.test.ts `settle()` already enqueues twice, so the sleep between is likely redundant).
- e2e `waitForTimeout` (22): fixtures.ts:32; popup-no-scroll.spec.ts:27,34; buddy.spec.ts:15,39,62,99; popup-flow.spec.ts:50; buddy-keyboard.spec.ts:25,59,65,74; buddy-size.spec.ts:30,49,75; panel-height.spec.ts:44,66,124; wait-after-break.spec.ts:55; mini-player.spec.ts:40,189,191. Each should wait on a locator or `expect.poll` state.
- Mock-call internals: focus/worker.test.ts:356 (DNR rule arg shape via `mock.calls[0]`), site-access/worker.test.ts:144, usage/worker.test.ts:102 (upsert args), calendar/worker.test.ts:81,163 (OAuth URL, fetch init), auth/worker.test.ts:63,81,84. These assert request shapes at the platform boundary, which is acceptable for a request-building contract; the DNR ones would be better as asserting the resulting installed rules (reconcile.test.ts already uses an `installed` fake, a better pattern). 13 `toHaveBeenCalledTimes` in total, worth a pass.
- Weak setup coverage: only one React component test exists (tests/ui/block-limit.test.tsx) against about 27 components in src/ui/components. This is a gap, not a violation; UI scaffolding is exempt from TDD per CLAUDE.md.
- tests/manifest.test.ts: see 4.

### Config files
- vitest.config.ts, playwright.config.ts: clean. Coverage `include` omits `src/ui`, which is intended. playwright `workers: 1`, `retries: 0` with 22 sleeps means the suite is slow and flake-prone by design.
- manifest.config.ts: clean; manifest.test.ts duplicates it.
- wxt.config.ts: lines 15 (`o`) and 19 (`r`) names; line ~21 `as typeof war` cast hides that the filter may drop the union type. Dead-ish: the `war` filter only removes entries with empty `matches`; verify that this branch can still occur given manifest.config.ts uses non-empty `matches` (grep shows all three entries have `matches: ["<all_urls>"]`), so the filter appears to be a no-op today. Confidence: medium; the WXT-generated content-script entries may add entries, so check a built manifest before deleting.

## Proposed cleanup chunks (ordered)

### Deletions
1. **Drop the WXT_PRO_PREVIEW flag from tests and CI**
   - Files: extension/tests/e2e/phase1.spec.ts, extension/tests/e2e/popup-no-scroll.spec.ts, .github/workflows/ci.yml:85, .github/workflows/e2e.yml:68, extension/src/shared/preview.ts (and its callers in src), docs notes in plover-testing skill.
   - Changes: pick the behaviour the product ships (per ROADMAP #726), delete the other branch and every `test.skip(preview)`. Merge phase1.spec.ts tests into the surviving spec.
   - Risk: medium; changes what the e2e suite covers. Needs the owner's call on which branch ships.
   - Verify: `pnpm build && pnpm e2e` with no env var set; grep for `PRO_PREVIEW` returns nothing.
2. **Remove or no-op-check the web_accessible_resources filter in wxt.config.ts**
   - Change: build, inspect `.output/chrome-mv3/manifest.json`, delete the `war` filter and its cast if no entry has empty `matches`.
   - Risk: low. Verify: built manifest is byte-identical before and after.
3. **Trim tests/manifest.test.ts to the permission tripwire**
   - Change: keep the permissions and optional host permission assertions; drop the verbatim web_accessible_resources copy.
   - Risk: low. Verify: `pnpm test`.

### Bug and flake fixes
4. **Replace real-clock sleeps in unit tests**
   - Files: state-port.test.ts:206, focus/worker.test.ts:377, auth/worker.test.ts:377, usage/worker.test.ts:36.
   - Change: use fake timers (`vi.advanceTimersByTimeAsync`) or await the queue; then run `node scripts/check-code-rules.mjs --update-baseline` to lower the baseline.
   - Risk: low. Verify: tests pass; baseline `real-clock-test` is empty.
5. **Replace e2e `waitForTimeout` with condition waits**
   - Files: the 10 e2e files listed in section 6. wait-after-break.spec.ts:55 uses `page.clock`.
   - Risk: medium (timing); run the suite 3 times. Verify: `grep -rn waitForTimeout extension/tests` returns nothing except documented exceptions; `pnpm e2e` green three runs in a row.
6. **Gate `shot()` screenshots behind an env var**
   - File: e2e/fixtures.ts. Change: skip when `PW_SCREENSHOTS` unset; remove the 300 ms sleep. Risk: low.

### Reshaping and renames
7. **Shared test support module**
   - New: extension/tests/support/{clock.ts, platform.ts, factories.ts}. Move `T0`, a typed `installPlatformStubs()` (DNR, permissions, scripting, tabs), and `makeTask`/`makeSession`. Migrate the 13 T0 files and 5 `as unknown as Record` sites in one PR per feature folder, deleting the old copies as you go.
   - Risk: medium (touches many files); behaviour preserving. Verify: `pnpm test`, then lower the `as-unknown-as` baseline.
8. **Type the mocks, remove remaining `as unknown as`**
   - Files: calendar/client.test.ts, state-port.test.ts, auth/session.test.ts, focus/worker.test.ts:356, e2e/popup-flow.spec.ts:154,178. Use `vi.fn<typeof fetch>()`, a `FakePort implements Port`, `page.evaluate` with a typed window declaration. Add a named `invalidCommand()` helper for the two malformed-command tests. Risk: low. Verify: typecheck, baseline `as-unknown-as` is empty for tests.
9. **Rename single-letter identifiers in tests and configs**
   - Mechanical: `p` to `page`, `r` to `resolve` or `rule`, `t`, `b`, `d`, `n`, `e`, `o`. Split by folder into 3 PRs (e2e, features, shared/worker/ui + wxt.config.ts). Convert the four >4-parameter helpers to option objects. Risk: low. Verify: `pnpm lint` shows zero id-length/id-denylist/max-params in tests; `pnpm test` green.
10. **Split the oversized test files**
    - timer/worker.test.ts (811) into commands / check-in / just-5-min / wait-after-break files; calendar/worker.test.ts (565), timer/bookkeeping.test.ts (555), tasks/worker.test.ts (448), stats.test.ts (439), auth/worker.test.ts (431), focus/worker.test.ts (403) as time allows. Each lands in `tests/features/<name>/` beside the existing file. Risk: low. Verify: same total test count before and after (`pnpm test` summary).
11. **Reshape e2e helpers**
    - Split fixtures.ts into fixtures.ts (Playwright fixtures), player-geometry.ts (`playerBox`), screenshots.ts (`shot`); add `openPopup`. Break `seedHistory` into `buildDay`/`buildBlocks` to clear complexity 16 and depth 4; type the `TITLES` tuple with a named type instead of an `as` cast. Parse the manifest JSON into a typed shape in `prepareExtensionCopy`. Risk: low-medium. Verify: `pnpm build && pnpm e2e`.
