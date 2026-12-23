---
name: plover-testing
description: Use when writing or debugging Vitest tests in this repo and hitting "Cannot access 'mockVariable' before initialization" from vi.mock hoisting, TS2532 "Object is possibly 'undefined'" combined with ESLint no-non-null-assertion in test files, or ESLint no-empty-function on stub methods in a vi.mock class.
---

# Plover Testing

## Overview

Footguns specific to writing Vitest tests in this repo: mocking pitfalls and TypeScript/ESLint interactions in test code.

## Quick reference

| Symptom / error                                                                                                          | Fix                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/worker/sender.test.ts` fails "lets a content script send each allowed command" after you add a content-script command | The test pins the exact `CONTENT_SCRIPT_COMMANDS` list. A new command from the content script needs three edits: the `Command` union, `CONTENT_SCRIPT_COMMANDS` in `worker/sender.ts` (if you skip it, the worker refuses it with `{ ok: false }` and nothing logs), and this test's list. Also update DESIGN §2.3 rule 7 and the privacy rule in §6 |
| e2e/worker test: Start then Skip immediately records no work session | `bookkeep` drops phases cut short in under 1 s (`MIN_SESSION_MS`) when `phaseStartedAt` is known | Advance fake time (unit) or wait >1 s (e2e) before Skip/Stop when the test needs the session |
| e2e can't find the "What are you working on?" textbox or **Just 5 min** on the popup's Now | Now opens on the timer card (**Start timer** is focused when idle). The task form opens from **Add a task** on the Tasks tab (in the panel, under the timer card); **Just 5 min** is in a saved task's ⋯ menu ("More actions for <title>"), so seed a task first. |
| A worker test that starts Just 5 min with `task/resume` fails with no handler / the timer never starts | `task/resume` is a task command: call `registerTaskHandlers()` in that `describe`'s `beforeEach` as well as the timer handlers. `timer/start` no longer takes `justFive`. |
| e2e asserting an exact "N more steps ↓" count breaks after a popup padding change | The count depends on how many rows fit the fixed 600 px frame. Seed enough steps that the cue must show, and assert the behaviour (at least 3 fully inside, each click reveals the next) rather than a count that only one layout produces. |
| `ReferenceError: Cannot access 'mockVariable' before initialization`                                                     | Declare mock vars with `vi.hoisted(...)`, not plain outer `const`/`let`                                                                                                  |
| `TS2532: Object is possibly 'undefined'` on `result[0].kind`, and `result[0]!.kind` fails ESLint `no-non-null-assertion` | Destructure + optional chaining: `const [r0] = result; expect(r0?.kind).toBe(...)`                                                                                       |
| ESLint `no-unsafe-optional-chaining` on `const { a, b } = mock.calls[0]?.[0];` in a test | Don't destructure straight off an optional chain. Take the value first (`const args = mock.calls[0]?.[0];`), assert with `toMatchObject`, then read fields with `args?.field` |
| ESLint `@typescript-eslint/no-empty-function` on stub methods in a `vi.mock` class (`start() {}`)                        | Use expression-bodied class fields: `start = () => undefined;` / `watch = async () => undefined;` (keep a real `class` body; Vitest 4 `new vi.fn(...)` mocks don't work) |
| e2e passes locally but fails now and then on CI with `getByText('Short break')` (or another phase label) not found right after `p.goto(popup.html)` | The test seeded a phase that ends a few seconds later (`phaseEndsAt: now + 8000`); on a busy runner the popup renders after the phase has already ended | Seed the phase long (`now + 60_000`) and end it on demand: set `timer.phaseEndsAt` to `Date.now()` in storage and create the `timer-phase` alarm a moment later (see `endBreak` in `wait-after-break.spec.ts`). Never race a seeded deadline against page load |
| A real-timer test passes locally but fails on CI with `expected [ …(3) ] to have a length of 2` (e.g. `state-port.test.ts` nudge window) | `setTimeout(fn, until - now)` can fire a moment before `Date.now()` reaches `until`, so the code posts the old state once more. Don't assert an exact count of posts; `vi.waitFor` on the final value (`posted.at(-1)`) and check the earlier ones loosely |
| e2e `expect(page.locator("plover-buddy")).toBeAttached()` times out on a fresh context, but only sometimes | The worker registers the buddy content script (`syncBuddyScript`) after it starts; a page opened before that never gets the buddy. The `serviceWorker` fixture polls `chrome.scripting.getRegisteredContentScripts({ids:["plover-buddy"]})` before handing off; keep that wait, and do the same for any new dynamically registered script |
| `prettier --check` fails on a new or edited test file (`pnpm lint` passes) | `pnpm lint` is ESLint only, so formatting is not checked there. Run `pnpm --filter ./extension exec prettier --write <explicit touched files>` before the verification chain; never run prettier on `docs/DESIGN.md` |
| Every `pnpm e2e` test fails in ~15 ms with `Executable doesn't exist at ...ms-playwright\chromium-NNNN\...` | A `@playwright/test` bump (Dependabot) needs a new browser build that isn't downloaded yet. Run `pnpm --filter ./extension exec playwright install chromium`, then rerun |
| Playwright `locator.check()` on a toggle times out with "Clicking the checkbox did not change its state" | The toggle is controlled: the worker decides, and it can stay unchecked (e.g. Focus mode waiting on a calendar-conflict offer). Use `.click()` and assert the resulting UI, not the checked state |
| e2e `page.getByRole(...)` / `locator()` finds nothing inside the on-page buddy or its menu | The buddy's shadow root is `mode: "closed"`, so DOM locators cannot enter it. Read the accessibility tree over CDP (`Accessibility.getFullAXTree`) as `buddy.spec.ts` does |
| CI Playwright job hits its 15-minute limit; clicks and `pressSequentially` time out at 10 s, but the same tests pass locally | The v8 bird is an animated WebGL shader on every page and popup. CI has no GPU, so it renders in software each frame and starves the CPU (the suite ran about 5x slower). The `context` fixture launches with `reducedMotion: "reduce"`, so the renderer draws one still frame. Keep it; a test that needs the animation sets motion back on its own page with `page.emulateMedia({ reducedMotion: "no-preference" })` |
| e2e `toBeVisible()` on text inside the panel iframe (or popup) times out at 8 s on CI only, passes locally; the same text takes 1.5 to 6.5 s to appear locally | Software WebGL compiles and links the bird shader on the page's main thread for seconds, and the panel cannot render the new state meanwhile. The `context` fixture launches with `--disable-gpu --disable-software-rasterizer`, so the bird shows its still image and the heading appears in about 100 ms. Keep the flags; test the canvas path only in a test that needs it (and expect it to be slow) |
| e2e "panel is shorter than its default" failed (491 against 480) after a redesign | Don't pin panel sizes to `DEFAULT_PANEL_HEIGHT`: the idle panel's content height changes with the design. Assert the iframe matches the height of the panel's `#root` (which takes its height from the content) |
| Cloud sandbox: `pnpm e2e` fails with `Executable doesn't exist at /opt/pw-browsers/chromium-NNNN/...` and `playwright install` is not allowed | The sandbox ships one preinstalled Chromium that is older than the pinned Playwright wants. Point the fixture at it: `PW_CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome \| head -1) pnpm exec playwright test <spec>` from `extension/` after `pnpm build` |
| Playwright `click()` on a control inside the in-page panel times out with "`<div class="plover-breakdown plover-card">` ... intercepts pointer events" in a short window | The panel is scaled with `transform: scale` (panelScale), and Playwright computes the click point inside the iframe without the scale, so it lands on another element. Use a tall viewport (900 px) so the panel is not scaled, or click by hand with the scale as `panel-height.spec.ts` does (`after.x + target.x * scale`) |
| Screenshots from an e2e spec are 1x even after `Emulation.setDeviceMetricsOverride({ deviceScaleFactor: 2 })` on a CDP session | The `context` fixture has no `deviceScaleFactor` and Playwright's screenshot resets the override. For @2x before/after shots, write a standalone Node script (outside the repo) that `launchPersistentContext("", { deviceScaleFactor: 2, colorScheme, executablePath: PW_CHROMIUM_PATH, args: [--load-extension=<copy of .output/chrome-mv3>] })`, seeds with the service worker's `chrome.storage.local.set`, and clips `page.screenshot`. For "before" shots build `origin/main` in a second `git worktree` |
| `popup-no-scroll.spec.ts › signed out popup fits the frame` fails with `Received: 43` after adding to the signed-out sign-in view | The popup is a fixed 600 px and the sign-in form must fit without scrolling. Tighten `.plover-surface-popup .signin` gaps and the buddy size (`Panel.css`) instead of hiding the form; remember `pnpm build` before re-running e2e or the old build is tested |
| ESLint `react-hooks/refs` on `ref.current = value` in a component body | Refs may not be written during render. Write the ref in a `useEffect` keyed on the value (see `ui/components/Buddy.tsx` mood ref) |
| e2e: the buddy menu shows no "Hide on this site" chip on `localhost` / `127.0.0.1` | `normalizeDomain` returns null for IP and single-label hosts, so the per-site chip never renders. Route a dotted host (e.g. `plover-test.example.com` via `context.route`) to test per-site behaviour |
| Playwright `toBeVisible()` on panel text fails with "strict mode violation: getByText('Which step did you finish?') resolved to 2 elements" | The panel also announces it in a visually hidden `role="alert"` (`.plover-sr`, "Check-in: which step did you finish?"); `getByText` is a substring match. Use `getByRole("heading", { name: ... })` or `{ exact: true }` |
| e2e: a tab from `context.newPage()` + `goto(url)` has one more `history.length` entry than expected (blocked page shows **Go back** instead of **Close tab**) | The `newPage()` about:blank stays in the tab's history. For a tab that must start with exactly one entry, open it from the worker: `serviceWorker.evaluate((url) => chrome.tabs.create({ url }), url)` and take it with `context.waitForEvent("page")` |
| e2e `hit(x, edge ± 6)` "outside the player" check now hits `PLOVER-BUDDY` | Mini player controls have 44 px hit areas that reach about 5 px (× size scale) past the drawn pill. Probe at least 10 px outside |
| A CSS `stroke-dasharray: 4 6` on the timer ring draws a solid or empty arc | The ring circle uses `pathLength={1}`, so dash units are fractions of the circle. Compute dashes in path units in TSX (`pausedDashes` in `TimerControls.tsx`) |
| e2e `getByText('Done: "<title>"')` fails only sometimes with "strict mode violation ... resolved to 2 elements" | The toast message is also announced in the panel's `.plover-sr` live region until the next phase change clears it. Scope to the toast: `p.locator(".plover-toast").getByText(...)` |
| e2e cannot find the mini player's buttons with `getByRole` (the page shows the player) | The content script mounts in a **closed** shadow root, so locators cannot see inside it. Click by geometry with `playerBox(w, h, { mode, corner, scale })` from `tests/e2e/fixtures.ts`; keep its widths and offsets in step with `entrypoints/content/buddy.css` |
| e2e `popup-no-scroll.spec.ts › tasks view scrolls its list inside the card` fails sometimes with `expect(locator).not.toBeInViewport()` / `viewport ratio 1` (or a sliver such as 0.13), with no UI change | Test data, not layout. The seed built 8 tasks with `now()` per task, and `sortSavedTasks` orders by `lastActiveAt` descending. Tasks made in the same millisecond keep array order (task 8 last, below the fold); if a millisecond boundary falls mid-loop, later tasks sort first and "Start Saved task number 8" lands inside the visible list. Give seeded tasks explicit, distinct `lastActiveAt` values (`newest - index * 1000`) whenever a test depends on list order. Reproduced about 1 in 40 runs with `--repeat-each=120 --workers=4`. See "Seeded tasks with equal timestamps" below |
| `pnpm exec playwright test tests/e2e/x.spec.ts` (or `pnpm e2e -- welcome` from the root) prints "No tests found" or runs all 58 tests on Windows | Playwright matches the filter against the Windows path (`testse2ex.spec.ts`), so a `/` path never matches, and `pnpm e2e -- <arg>` passes `--` through. From `extension/`, run `pnpm exec playwright test x.spec` (a bare file-name fragment). A file that fails to compile also shows only "No tests found": check `playwright test --list` for a SyntaxError. |
| ESLint `react-hooks/refs` or `react-hooks/immutability` on a custom hook that returns `{ ref, ...values }` or sets `.current` on a ref it was given | The React compiler rules treat a ref bundled into a returned object as read during render, and a passed-in ref as immutable | Create the ref in the component and pass it in; have the hook return functions (`measure()`, `start()`) that touch `.current` in events or effects |
| e2e `panel-height.spec.ts › a very short window still shows the whole panel` fails about 1 run in 8 with `expect(box.height).toBeGreaterThan(100)` receiving 18 | Not a test race: the panel iframe really shrinks to 18 px for a moment. The panel page renders an empty `.plover-panel` until state arrives and `entrypoints/panel/main.tsx` reported that placeholder's height, so the content script scaled the frame to 18 px, then back. The placeholder now has `aria-busy` and `main.tsx` skips the report while it is there. Sample the box over a stretch (as the spec does) rather than reading once |
| A unit test fails with `storage.local.getKeys not implemented: mock the function yourself` | WXT's fake storage throws for some real `chrome.storage` methods. `tests/support/setup.ts` (a Vitest `setupFiles` entry) implements `getKeys`; add the next missing method there, not in each test |
| `pnpm e2e --grep -i foo` fails with `unknown option '-i'` | Playwright `--grep` is already case-insensitive and has no `-i` flag | Drop `-i`: `pnpm e2e --grep foo` |

## Details

### vi.mock hoisted variable ReferenceError

**Symptom:** `ReferenceError: Cannot access 'mockVariable' before initialization` during Vitest runs.
**Root cause:** `vi.mock` is hoisted to the top of the file before outer variables are defined.
**Fix:** Use `vi.hoisted` to declare mock variables so they are initialized before any hoisted `vi.mock` blocks run.

### noUncheckedIndexedAccess + no-non-null-assertion forces destructure pattern in tests

**Symptom:** Test code using `result[0].kind` fails typecheck with `TS2532: Object is possibly 'undefined'` (tsconfig has `noUncheckedIndexedAccess`). Switching to `result[0]!.kind` then fails ESLint `@typescript-eslint/no-non-null-assertion`.
**Root cause:** Both rules are intentionally on together. There is no non-null-assertion escape hatch; tests must be written so the type system can prove non-`undefined`.
**Fix:** Destructure + optional chaining:

```ts
const result = listSomething();
expect(result).toHaveLength(2);
const [r0, r1] = result;
expect(r0?.kind).toBe("file_added");
```

When `r0` is undefined, `r0?.kind` is `undefined` and the `toBe(...)` assertion fails, same semantics as `!.` but lint-clean.

### Empty stub methods in vi.mock classes fail no-empty-function

**Symptom:** `pnpm lint` reports `Unexpected empty method 'start'` (`@typescript-eslint/no-empty-function`) on test mocks like `class { start() {} stop() {} }`.
**Root cause:** The rule applies to test files too, and Vitest 4 requires mocked constructors to be real `class` bodies (`vi.fn(() => ...)` with `new` fails).
**Fix:** Declare stubs as expression-bodied class fields: `start = () => undefined;`, `watch = async () => undefined;`. Non-empty bodies satisfy the rule without comments.

### Seeded tasks with equal timestamps (e2e order flake)

**Symptom:** a spec that asserts which saved task is visible, or scrolled out, fails about 1 run in 40 on layout checks such as `not.toBeInViewport()` while the list layout is fine (`scrollHeight` > `clientHeight`, `scrollTop` 0).
**Root cause:** the `task()` helper stamps `createdAt` and `lastActiveAt` with `Date.now()`. `sortSavedTasks` sorts by `lastActiveAt` descending. Eight tasks built in one tick tie, so the order is the array order. When the clock ticks over mid-loop, the later tasks are newer and sort to the top, so the task the test expects at the bottom sits in the middle.
**Fix:** pass an explicit `lastActiveAt` per task (`newest - index * 1000`) when the test depends on order. To find this class of flake, run the spec with `--repeat-each=120 --workers=4` and dump the button's rect and the list's `scrollTop`; a rect that disagrees with the row order points at sorting, not layout.
**Also:** popup specs wait for `.plover-panel > :not(svg)` (the panel renders an empty `.plover-panel` until state arrives) and `document.fonts.ready` instead of a fixed sleep, and wait two animation frames instead of `waitForTimeout(100)` after a wheel event.

### Timer-boundary flake on CI
**Symptom:** `registerStatePort > re-posts when a nudge window expires` failed once on a `push: main` run (`expected [ …(3) ] to have a length of 2 but got 3`), then passed on the next run and every local run.
**Root cause:** the port schedules its next push with `setTimeout(push, nudgeUntil - now)`. A timer can fire a little before `Date.now()` passes `nudgeUntil`, so that push still sees the nudge as open and posts `nudging` again before the calm snapshot. On a slow runner the extra post lands before the test checks.
**Fix:** wait for the final value instead of a count: `await vi.waitFor(() => expect(posted.at(-1)).toEqual(calm))`, then check that every earlier post is the old state.

### New test files fail prettier while lint is green

**Symptom:** `pnpm --filter ./extension exec prettier --check tests/e2e/history.spec.ts` reports "Code style issues found", while `pnpm lint` exits 0.
**Root cause:** the lint script runs ESLint only. Prettier runs on staged files via lint-staged at commit time, so an unformatted file passes every root script until someone checks formatting by hand.
**Fix:** format the explicit list of touched files, e.g. `pnpm --filter ./extension exec prettier --write tests/e2e/history.spec.ts tests/features/stats/stats.test.ts`, then re-run `prettier --check` on the same list. Do not pass a directory glob (see `plover-git-safety`).

### Cloud sandbox e2e and WebGL

The cloud container's Chromium (`/opt/pw-browsers/chromium-*`) can lag the `@playwright/test` pin. `fixtures.ts` reads `PW_CHROMIUM_PATH` as `executablePath`, so set it instead of installing a browser. Headless Chromium there renders WebGL through SwiftShader, so the buddy canvas draws when run by hand (`shot()` writes to `tests/e2e/.screens/`, git-ignored). The e2e `context` fixture now launches with `--disable-gpu --disable-software-rasterizer`, so WebGL is off and e2e draws the still image: SwiftShader compiling the shader stalled the panel's main thread for 1.5 to 6.5 s (about 100 ms without it), which beat an 8 s `toBeVisible` on CI. `addInitScript` stubs only the main world, not the content script's isolated world, so use the launch flags (not a `getContext` stub) to test the mini player's fallback.

### Writing refs during render

`react-hooks/refs` (eslint-plugin-react-hooks v6+) rejects `ref.current = x` in the component body. Mirror a prop into a ref with `useEffect(() => { ref.current = x; }, [x])`.

### Hooks that return or mutate refs

Splitting a long component into hooks (`useStepSlide`, `useBuddyDrag`) tripped `react-hooks/refs` when the hook returned `{ cardRef, height }`, and `react-hooks/immutability` when it assigned `props.ref.current`. The fix that passed: `const cardRef = useRef(null)` stays in the component, the hook takes it as an argument, and everything that reads or writes `.current` runs inside a returned function, an event handler or an effect.

### Playwright `--grep` has no `-i`

`playwright test --grep <regex>` matches case-insensitively already. Passing `-i` (habit from `grep -i`) makes Playwright exit with `unknown option '-i'` before any test runs.

### Panel iframe flashes to 18 px while loading

**Symptom:** `panel-height.spec.ts › a very short window still shows the whole panel` fails about 1 run in 8 (`Received: 18`). A sampled box height reads `[130, 18, 130]`.
**Root cause:** the panel page renders an empty `.plover-panel` until `useExtensionState` is ready. The `ResizeObserver` in `entrypoints/panel/main.tsx` posted that placeholder's height to the content script, which set the iframe to it, and the real height arrived later. A user saw the panel collapse and reopen. The test only passed when its single read missed the 18 px window.
**Fix:** the placeholder carries `aria-busy="true"` and `main.tsx` does not report while one is in the DOM, so the frame keeps its previous size until the real content exists. The spec now samples the height for 500 ms and asserts the minimum. A one-off read of a value that moves while a page loads is a product question first: sample it over time before deciding it is a race.

### e2e: `getByText("Stopwatch")` is a strict-mode violation; dark screenshots need `emulateMedia`

**Symptom:** `expect(list.getByText("Stopwatch")).toBeVisible()` fails with "resolved to 2 elements" because a neighbouring line also contains the word ("the Timer / Stopwatch switch"). Separately, setting `document.documentElement.dataset.theme = "dark"` before `shot()` still produces a light screenshot: the page re-applies the stored theme.
**Fix:** pass `{ exact: true }` to `getByText` when one label is a substring of another. For dark-mode screenshots call `page.emulateMedia({ colorScheme: "dark" })` before `goto`.
