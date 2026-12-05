---
name: plover-extension-wxt
description: Use when working in extension/ (WXT MV3 package), pnpm hangs on the corporate network, content script needs extension state, or when hitting 'Missing "./testing" specifier in "wxt" package' from vitest.config.ts, TS2304 "Cannot find name 'defineBackground'" / 'defineContentScript' / 'createShadowRootUi' or TS17004 "Cannot use JSX unless the '--jsx' flag is provided" from tsc, a missing extension/.wxt directory after the first pnpm add/install, or eslint "@typescript-eslint/no-empty-function" on defineBackground(() => {}).
---

# Plover extension (WXT) footguns

## Overview
Footguns specific to `extension/` (package `plover-extension`, WXT 0.21, Vitest 4, React 18).

## Quick reference
| Symptom / error | Cause | Fix |
|---|---|---|
| `Missing "./testing" specifier in "wxt" package` loading vitest.config.ts | Wrong import path | `import { WxtVitest } from 'wxt/testing/vitest-plugin'` |
| TS2304 `Cannot find name 'defineBackground'` / `createShadowRootUi` | tsconfig `include` override lists `.wxt/wxt.d.ts`; tsc skips dot-dir files, so auto-import globals are not loaded | Remove `include`/`exclude` from `extension/tsconfig.json`; inherit from `./.wxt/tsconfig.json` |
| TS17004 `Cannot use JSX unless the '--jsx' flag` | `.wxt/tsconfig.json` sets no `jsx` | Add `"jsx": "react-jsx"` to compilerOptions |
| New entrypoint dir named `history` (or `bookmarks`, `newtab`) adds `chrome_url_overrides` to the built manifest | WXT treats those names as browser page overrides, which would replace Chrome's own page | Name it differently (e.g. `task-history`); diff the built `manifest.json` after adding any entrypoint |
| Buddy renders under a page's fixed header/chat widget even with `zIndex: 2147483647` | WXT's shadow-root reset `:host{all:initial !important}` overrides the inline `position`/`z-index` WXT puts on the host, and an inline `!important` from outside the shadow still loses to the shadow's own `!important` | Add an `!important` `:host { position: fixed; z-index: 2147483647 }` rule in the UI's own CSS (it loads after the reset); check with `getComputedStyle(host)` / `elementFromPoint` |
| No `extension/.wxt` after first `pnpm add` | `postinstall: wxt prepare` ran before `wxt.config.ts` existed | Run `pnpm --filter ./extension exec wxt prepare` once (later installs and CI are fine) |
| eslint `no-empty-function` on `defineBackground(() => {})` | typescript-eslint strict | Use `defineBackground(() => undefined)` |
| Alarm/message handlers silently stop firing in tests after the first test | `fakeBrowser.reset()` removes all event listeners, including the `alarms.onAlarm` router | Re-register in `beforeEach` after reset; `onAlarm()` in `worker/alarms.ts` re-adds the router when `hasListener` is false |
| `TypeError: object is not iterable` from `Promise.all(fakeBrowser.alarms.onAlarm.trigger(...))`; TS2345 missing `persistAcrossSessions` | `trigger()` already returns a Promise; `Alarm` requires `persistAcrossSessions` | `await fakeBrowser.alarms.onAlarm.trigger({ name, scheduledTime, persistAcrossSessions: false })` |
| Previously green dispatch tests fail with `supabaseUrl is required` or `not signed in` | `dispatch` gates `GATED_COMMANDS` via `isSignedIn()`, which builds a real Supabase client (env vars are empty in tests) | In tests of gated commands: `vi.mock("@/features/auth/session", async (orig) => ({ ...(await orig<typeof import("@/features/auth/session")>()), isSignedIn: async () => true }))` |
| TS2322 on `declarativeNetRequest` rule literals (`type: "redirect"`, `resourceTypes: ["main_frame"]`) | `@types/chrome` models these as enums, string literals are not assignable | Cast: `"main_frame" as chrome.declarativeNetRequest.ResourceType`, `"redirect" as chrome.declarativeNetRequest.RuleActionType` |
| `browser.declarativeNetRequest` undefined in tests | `fakeBrowser` does not implement it | In `beforeEach`: `(fakeBrowser as unknown as Record<string, unknown>).declarativeNetRequest = { updateDynamicRules: vi.fn(), getDynamicRules: vi.fn(async () => []) }`; `vi.spyOn(fakeBrowser.tabs, "query")` for tabs |
| Calendar token parse returns null / interactive OAuth blocks every command | Implicit flow puts `access_token` in the URL fragment (`#`), not `?`; `calendar/connect` runs `launchWebAuthFlow` interactively for minutes | Parse `returned.split("#")[1]` with `URLSearchParams`; keep `calendar/connect` in `UNQUEUED_COMMANDS` and `enqueue` only the writes; alarm refresh uses `getCalendarToken(false)` plus a 10 s AbortController |
| `No projects matched the filters` for `pnpm --filter ./extension ...` | `./extension` resolves relative to cwd; shell was already inside `extension/` | Run from repo root, or inside `extension/` use `pnpm exec <tool>` |
| Content script can read the Supabase session; or buddy shows nothing / `storage.local` access errors in the content script | `storage.local` holds `sb-*-auth-token` and defaults to being readable from content scripts | Worker calls `browser.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })` at startup (defense-in-depth only: support varies by browser, failure is just logged); content script reads only the slim `BuddySnapshot` over the `plover-state` port, never `storage.local` |
| Host page can read the password / task text typed into the in-page buddy panel | `createShadowRootUi` defaults to `mode: "open"` (`host.shadowRoot` is readable); key events bubble to page listeners anyway | Never render `Panel`/`SignIn` or user data in the content-script world. Blob uses `mode: "closed"`; the panel is `createIframeUi({ page: "/panel.html" })`, a cross-origin extension page that reads storage itself. `panel.html` must be in `web_accessible_resources` (`use_dynamic_url: true`; `blocked.html` stays static, see DNR row) |
| Blocked sites no longer redirect / blocked page fails to load after adding `use_dynamic_url` | DNR redirect target must not use `use_dynamic_url`: `redirect.extensionPath` to a dynamic-only web-accessible resource is a known-fragile combination | Keep `blocked.html` in its own WAR entry without `use_dynamic_url`; only `panel.html` (loaded via `runtime.getURL` in `createIframeUi`, which returns the dynamic URL) uses `use_dynamic_url: true` |
| TS2322 `"/panel.html"` not assignable to `HtmlPublicPath` | New entrypoint not in the generated types yet | `pnpm --filter ./extension exec wxt prepare` after adding `src/entrypoints/<name>/index.html` |
| TS2345 `"/icon/128.png"` not assignable to `PublicPath` in `browser.runtime.getURL` | Files added to `extension/public/` are not in the generated `PublicPath` union until types are regenerated | `pnpm --filter ./extension exec wxt prepare` after adding public files. Icons live at `extension/public/icon/{16,32,48,128}.png`; WXT adds them to the manifest `icons` automatically |
| Buddy stays "nudging" after the nudge window ended | Snapshot is pushed only on `storage.onChanged`; `nudgeUntil`/`celebrateUntil` expire with no storage write | `registerStatePort` re-posts with `setTimeout` at the earliest open window expiry |
| One test hangs and every later test in the same file times out | The command queue is module-global; a test that leaves a queued handler awaiting a never-resolved promise blocks `tail` for the whole file | Expected while RED; make network work unqueued, and resolve the pending promise (`finish(...)`) in the test before it ends |
| `action.openPopup` / `runtime.openOptionsPage` "not implemented" in tests | fakeBrowser stubs them as not-mocked | `Object.assign(fakeBrowser.action, { openPopup: vi.fn(...) })`; `fakeBrowser.notifications.onClicked.trigger(id)` works |
| e2e seeds `timer` with a phase ending in 3 s but nothing happens at the end | Seeding `chrome.storage.local` does not create the `timer-phase` alarm (only `reconcileTimer` on startup/install or `applyTransition` does) | In the spec also `serviceWorker.evaluate(when => chrome.alarms.create("timer-phase", { when }), end)`; unpacked extensions have no minimum alarm delay |
| `runtime.getManifest not implemented` / `runtime.setUninstallURL not implemented`, e.g. every `reconcile` or `syncBuddyScript` test failing at once | fakeBrowser doesn't implement either; `syncBuddyScript` calls both, and `reconcile` calls `syncBuddyScript` | In `beforeEach`: `Object.assign(fakeBrowser.runtime, { getManifest: () => ({ version: "1.2.3" }), setUninstallURL: vi.fn() })` in every test file that reaches `syncBuddyScript` |
| `action.getBadgeText not implemented` asserting the badge in a worker test | fakeBrowser has no in-memory badge | `vi.spyOn(fakeBrowser.action, "setBadgeText")` and assert `toHaveBeenLastCalledWith({ text })` |
| Alarms `focus-nudge` / `calendar-refresh` / `calendar-headsup` missing after update or browser restart | Only the timer was reconciled on `onStartup`/`onInstalled` | `worker/reconcile.ts`: queued timer + focus reconcile, then unqueued calendar refresh |
| `fakeBrowser.runtime.onConnect.trigger` is not a function / `addListener not implemented` | fakeBrowser has no in-memory `runtime.onConnect` | `vi.spyOn(fakeBrowser.runtime.onConnect, "addListener").mockImplementation(fn => void (onConnect = fn))` and call the captured listener with a stub port; `vi.restoreAllMocks()` afterwards |
| Settings/tasks arrive `undefined` in tests after `storage.local.get(keys)` | fakeBrowser returns missing keys as `undefined`, so `{ ...DEFAULT, ...stored }` overwrites defaults | Use `loadLocalState()` in `shared/storage.ts` (skips undefined values) |
| Buddy circle (56px) renders on the whole panel | Panel root class `plover-buddy` collided with the `Buddy` art class | Panel surface classes are `plover-surface-<surface>`; `plover-buddy*` is reserved for `Buddy` |
| eslint `no-restricted-imports` on `@/worker/*` or `@/features/*/worker` in `ui/` or a page entrypoint | `worker.ts` files register handlers/alarms and use the queue; importing one bundles worker listeners into a page | Send a command via `@/shared/messages`; move shared pure logic to `features/<name>/<file>.ts` (not `worker.ts`) or `shared/` |
| Built manifest gains `host_permissions` after switching the buddy to `registration: "runtime"` | WXT copies a runtime content script's `matches` into `host_permissions` (`core/utils/manifest.mjs`) | Declare **no** `matches` on the runtime script; the worker passes matches to `scripting.registerContentScripts` (`features/site-access/worker.ts`) |
| Buddy renders unstyled on pages after moving to runtime registration | With `cssInjectionMode: "ui"`, `createShadowRootUi` fetches `/content-scripts/content.css`; WXT's auto WAR entry for it copies the script's `matches`, so it becomes `matches: []` | Add an explicit WAR entry `{ resources: ["content-scripts/content.css"], matches: ["<all_urls>"], use_dynamic_url: true }` in `manifest.config.ts`; the `build:manifestGenerated` hook in `wxt.config.ts` drops WXT's leftover `matches: []` duplicate |
| TS2820 `"content-scripts/content.js"` not assignable to `ScriptPublicPath` on `scripting.executeScript` | WXT types `files` as leading-slash public paths; `registerContentScripts` takes plain strings | Cast at the call: `files: [FILE as ScriptPublicPath]` (`import type { ScriptPublicPath } from "wxt/utils/inject-script"`) |
| TS2769 "No overload matches this call" on `browser.runtime.getURL("/welcome.html")` after switching branches | `.wxt/` types are generated per checkout; a branch that adds an entrypoint isn't in `PublicPath` until regenerated | `pnpm --filter ./extension exec wxt prepare` after checking out a branch that adds/removes entrypoints |
| A shared UI component (e.g. `SignIn`) renders unstyled on the welcome/options page but fine in the popup | Its rules lived in `Panel.css`, which only pages rendering `Panel` load | Give the component its own `<Name>.css` imported by the component file; page-wide primitives (buttons, inputs, tokens) go in `ui/base.css` |
| `pnpm` hangs / ConnectTimeoutError on corporate network | corepack `pnpm` shim fetches from npm | `export PATH=~/Library/pnpm:$PATH` before pnpm commands (see `plover-pnpm-workspace`) |
| `sed -i 's/.../'` fails "undefined label" on macOS | BSD sed takes the next arg as the backup suffix | `sed -i '' 's/.../'` or edit with a script |
| ESLint `react-hooks/purity` "Cannot call impure function during render" on `useState(Date.now())` | The argument is evaluated on every render | Use a lazy initializer: `useState(() => Date.now())` |
| Headless Playwright run shows no buddy on pages | Site access is an optional permission and the content script is registered only once it's granted; `--load-extension` grants nothing | Test against a copy of `.output/chrome-mv3` whose `manifest.json` adds `"host_permissions": ["<all_urls>"]` (never ship that) |
| A one-off Playwright script fails to launch: the browser for its version (e.g. `chromium-1248`) isn't downloaded, and the download is blocked on the corporate network | Install `playwright` into the scratchpad with `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` and pass `executablePath` to the cached build under `~/Library/Caches/ms-playwright/chromium-*/…/Google Chrome for Testing`. Extensions need `launchPersistentContext` with `headless: false` + `--headless=new`, `--load-extension`; read the ID from the service worker URL |
| A UI detail is invisible in the light theme but fine in dark | In light, `--color-bg-quiet` and `--color-border-decorative` are the same colour (`#d9cfb4`), so anything drawn in one on top of the other disappears. For marks on a quiet surface use `color-mix(in srgb, var(--color-text-primary) 18%, transparent)`, and screenshot both themes |
| Headless popup check can't find **Save for later** (or other task controls) after `timer/start` | Those controls render only with an active task (`canPark={activeTask !== undefined}`); a bare `timer/start` has none | Seed `tasks` and `activeTaskId` in `storage.local` (plus a fake `sb-*-auth-token` and `needsSignIn: false` to pass the sign-in gate) before `timer/start`, then reload the popup |
| Need to test `externally_connectable` / `onMessageExternal` without deploying the website | A page on another origin gets no `chrome.runtime` at all, and the real site may not have the new code yet | In Playwright, `ctx.route(/^https:\/\/tryplover\.com\/.*/, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))` then `goto('https://tryplover.com/connect')`: Chrome treats the routed page as that origin, so `chrome.runtime.sendMessage(extId, msg, cb)` reaches the worker. Route a second origin to confirm it sees no `chrome.runtime` |
| The **Open Plover** shortcut (`_execute_action` `suggested_key`) does nothing; `chrome.commands.getAll()` shows `shortcut: ""` | Chrome (seen on 156, Windows, clean profile) silently refuses some suggested keys, including **Alt+Shift+P**; other keys in the same manifest register | Read `chrome.commands.getAll()` from the service worker on a clean profile before shipping a suggested key. Alt+Shift+O and Ctrl+Shift+Y registered in the same test. Copy that names the key must match |
| "Start my first task" opens the popup and it vanishes at once | `action.openPopup()` succeeded, then the page called `window.close()`; closing the tab the popup belongs to closes the popup too (Chrome 156) | Call `openPopup()` and leave the tab open; fall back to `window.close()` only if `openPopup()` throws |
| A Puppeteer check of an extension page in `chrome-mv3-dev` logs "calling ReactDOMClient.createRoot() on a container that has already been passed to createRoot()" and finds duplicated elements | WXT dev mode's HMR runs the entry module twice in that page | Check UI against a production build (`pnpm build`, load `.output/chrome-mv3`); the warning doesn't happen there |
| Headless e2e: buddy never draws, or `Missing .output/chrome-mv3` | Production build has no `host_permissions`; the buddy needs `<all_urls>` | `tests/e2e/fixtures.ts` copies the build and adds `host_permissions: ["<all_urls>"]`; run `pnpm build` before `pnpm e2e` |
| In-page panel iframe never shrinks to its content (height stays at the iframe size) | `min-height: 100vh` on the panel root equals the iframe height, so a ResizeObserver on `#root` always reports the iframe height | Only the popup surface sets `min-height: 100vh`; the buddy surface must size to content |
| `permissions.getAll not implemented` (from `installRules`/`setBlocking`) in a calendar or timer test that never touches blocking | A worker test now registers focus handlers (or imports a path that does), and a timer `stopped` event runs `setFocus(false)` -> `setBlocking` | Stub `declarativeNetRequest` and `permissions.getAll` in `beforeEach` (see `tests/features/calendar/worker.test.ts`); timer-event listeners are module-level and survive `fakeBrowser.reset()`, so cross-feature tests see them all |
| Popup e2e: after Undo the Resume button is never focused (focus target silently dropped) | A toast/undo callback built at click time closes over the old `local.tasks`; `announce()` records that stale array and the focus effect treats "tasks changed" as "give up" | Keep undo as data (`{kind, task}`) in state and build the handler at render time, so `announce`/`requestFocus` see current state |
| Panel height e2e (`panel-height.spec`): Pause is cut off after adding chrome to the 320 px panel | The in-page panel is capped at viewport minus the buddy offset (about 574 px in the 720 px test); each extra row counts | Put new chrome on an existing row (the eyebrow shares the top row with the icons); never add a standalone row to the buddy surface |
| Returning to the popup Now tab steals focus to Pause or Start | `TimerControls` focuses on mount when `autoFocusPause`/`awaitingStart` is true, and tab views unmount | `Panel` passes `arrived` (cleared on a tab click, set again when idle or awaitingStart flips) as `autoFocusPause`/`focusStart` |
| A closed `<dialog>` is visible on load and e2e says "`<dialog>` intercepts pointer events" on the button that should open it | A class with `display: flex` (e.g. `.plover-card`) on the `<dialog>` beats the UA rule `dialog:not([open]) { display: none }` | Add `.your-dialog:not([open]) { display: none; }` next to any layout class put on a `<dialog>` (see `entrypoints/blocked/blocked.css`) |
| `git status` shows dozens of `tests/**` files modified after `npx prettier --write` from the repo root | Prettier run outside `extension/` ignores the workspace config and rewrites CRLF working-copy files to LF; `git diff --stat` shows no content change | Run prettier from `extension/` (or `pnpm --filter ./extension exec prettier --write`); harmless but noisy. In the same area, the timer card is now about 330 px tall, so on the panel and the 600 px popup it must stay the first card of the Now view (above the task card) or `panel-height.spec` and `checkin.spec` fail |
| Playwright `locator.check()` on a segmented control says "Clicking the checkbox did not change its state" | The radio `<input>` is 1 px and `opacity: 0` inside a styled `<label class="segment">`, so even `{ force: true }` clicks the wrong spot | Click the label (`p.locator("label.segment", { hasText: "10 min" }).click()`), then assert `toBeChecked()` on the radio |

## Details

### Vitest plugin import path
**Symptom:** `failed to load config ... Missing "./testing" specifier in "wxt" package`.
**Root cause:** wxt exports only `wxt/testing/vitest-plugin` and `wxt/testing/fake-browser`.
**Fix:** `import { WxtVitest } from 'wxt/testing/vitest-plugin'`.

### tsconfig include breaks WXT auto-imports
**Symptom:** `pnpm --filter ./extension typecheck` reports TS2304 for `defineBackground`, `defineContentScript`, `createShadowRootUi`, plus implicit-any on callbacks.
**Root cause:** `extension/tsconfig.json` overrode `include` with `.wxt/wxt.d.ts`; tsc did not pick up that dot-directory file, so the generated global declarations were never loaded. The generated `.wxt/tsconfig.json` already includes `../**/*` and `./wxt.d.ts`.
**Fix:** drop `include`/`exclude`, keep only strict flags and `jsx: react-jsx`, and `types: ["chrome"]`.

### wxt prepare on first install
**Symptom:** `extension/.wxt` missing, typecheck fails with "File '.wxt/tsconfig.json' not found".
**Root cause:** the `postinstall` script ran at `pnpm add` time, before `wxt.config.ts` existed.
**Fix:** run `pnpm --filter ./extension exec wxt prepare` once; CI is fine because config exists by then.

### no-empty-function
**Symptom:** `@typescript-eslint/no-empty-function` on a stub `defineBackground(() => {})`.
**Fix:** return `undefined` explicitly: `defineBackground(() => undefined)`.

### fakeBrowser reset drops listeners; trigger is async
**Symptom:** the second and later tests never see alarm handlers run; or `Promise.all(trigger(...))` throws "object is not iterable".
**Root cause:** `fakeBrowser.reset()` calls `removeAllListeners()` on every event; `trigger()` returns one awaited Promise, not an array.
**Fix:** register handlers (`registerTimerHandlers()` etc.) in `beforeEach` after `reset()`, and `await fakeBrowser.alarms.onAlarm.trigger(alarm)`. Use `vi.useFakeTimers({ toFake: ['Date'] })` plus `vi.setSystemTime` for time; fakeBrowser alarms read `Date.now()`.

### Sign-in gate breaks tests of gated commands
**Symptom:** timer/task/focus tests that dispatch `timer/start`, `task/save`, etc. fail with `supabaseUrl is required` or `{ ok: false, error: 'not signed in' }`.
**Root cause:** `dispatch` in `worker/controller.ts` checks `isSignedIn()` for every type in `GATED_COMMANDS`; `getSupabase()` reads `import.meta.env.WXT_SUPABASE_*`, empty under Vitest.
**Fix:** mock `isSignedIn` (see table) or mock `@supabase/supabase-js` with `vi.hoisted` and stub `auth.getSession`. Never `await dispatch()`/`enqueue()` from inside a handler or alarm/timer listener: they run inside the single queue and would deadlock.

### Path filters are cwd-relative
**Symptom:** `No projects matched the filters` for `pnpm --filter ./extension exec vitest ...`.
**Root cause:** `./extension` is resolved from the current directory; after `cd extension` it does not exist.
**Fix:** run filtered commands from the repo root, or use plain `pnpm exec <tool>` inside `extension/`.

### Calendar OAuth (implicit flow) in the worker
**Symptom:** token never found after `launchWebAuthFlow`, or the whole command queue stalls while the consent window is open.
**Root cause:** Google's `response_type=token` redirect carries `#access_token=...&expires_in=...` (fragment). Interactive flows can take minutes.
**Fix:** `requestToken` in `features/calendar/client.ts` parses the fragment; `calendar/connect` is unqueued and enqueues only the token/state writes. `launchWebAuthFlow` failures (closed window, interaction required) resolve to `null`, never throw.

### Content script must not read storage.local
**Symptom:** risk, not an error: any page-injected script context could read `sb-*-auth-token`.
**Root cause:** `storage.local` defaults to `TRUSTED_AND_UNTRUSTED_CONTEXTS`.
**Fix:** `setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })` at the top of `defineBackground`, every start. Treat it as defense-in-depth, not a guarantee: browser support varies and a failure is only logged. The real protection is that the content script never touches `storage.local`: it gets `BuddySnapshot = { buddyState, nudgeText, checkInPending }` over a long-lived port (`plover-state`, built in `worker/state-port.ts`), with no tasks, steps, calendar data or `sb-*` keys. `useBuddySnapshot()` reconnects on `onDisconnect` because the worker can be suspended. `storage.sync` settings stay directly readable/writable.

**Known, deferred:** every reconnect wakes the worker after it idles out. Accepted for now since the snapshot is tiny.

### In-page panel is an iframe, not shadow DOM
**Symptom:** risk: any page script could read `host.shadowRoot` input values (password, task text) from the old in-page `Panel`, and could click its buttons.
**Root cause:** WXT's `createShadowRootUi` defaults to `mode: "open"`; even a closed root lets key events bubble to page `window` listeners.
**Fix:** the blob shadow root uses `mode: "closed"` and only renders the blob, a bubble (nudge text / "Which step did you finish?") and the hide menu. The panel is `createIframeUi(ctx, { page: "/panel.html", position: "inline", anchor: "html" })`, mounted lazily on the first blob click and toggled with `wrapper.style.display` only from the content script's own blob/bubble click (no close button, never trust `window.postMessage` from the page). `panel.html` renders `<Panel surface="buddy" />` with direct storage reads like the popup. Verify with `grep -n "Panel\|SignIn" src/entrypoints/content/`.

### Keep network out of the command queue
**Symptom:** every command stalls while Supabase or Google is slow.
**Root cause:** `dispatch` serialises all non-`UNQUEUED_COMMANDS` through one promise chain; alarm handlers registered with `onAlarm` run inside it too.
**Fix:** add network-bound commands to `UNQUEUED_COMMANDS` (`auth/google`, `auth/password`, `auth/signOut`, `task/decompose`, `calendar/connect`) and `enqueue` only the storage writes; register network alarms with `onAlarm(name, fn, { queued: false })` (`calendar-refresh`). An unqueued function that enqueues must never be called from inside the queue: `calendar/connect` enqueues its writes, waits, then calls `refreshCalendar()` outside. Non-interactive `launchWebAuthFlow` gets `timeoutMsForNonInteractive: 10000`. The enqueued write re-checks `calendarConnected` so a disconnect during the fetch wins.

### Runtime-registered buddy content script
**Symptom:** after `defineContentScript({ registration: "runtime", matches: [...] })`, `pnpm build` still emits install-time `host_permissions`; after dropping `matches`, the buddy CSS would 404 from pages.
**Root cause:** WXT derives both `host_permissions` and the `content-scripts/<name>.css` web-accessible entry from the runtime script's `matches`.
**Fix:** no `matches` on the script; register it from the worker with the granted origins; declare the CSS WAR entry explicitly with `<all_urls>`, and drop WXT's auto entry (now `matches: []`) in a `build:manifestGenerated` hook so the built manifest has one entry per resource. Check `extension/.output/chrome-mv3/manifest.json` after `pnpm build` (dev mode always adds `tabs` + `scripting`, so only the build output is meaningful).

### Refused suggested shortcut
**Symptom:** "Press Alt+Shift+P to open me" does nothing. `chrome.commands.getAll()` in the worker returns `{"name":"_execute_action","shortcut":""}`, while WXT's dev-only `wxt:reload-extension` (Alt+R) is assigned.
**Root cause:** Chrome skips a `suggested_key` it won't assign, with no warning. On Chrome 156 (Windows) it refused Alt+Shift+P on a brand-new profile; Alt+Shift+O and Ctrl+Shift+Y registered.
**Fix:** pick a key that registers, check it in a clean profile (load the build with Puppeteer `enableExtensions` + `browser.installExtension(path)`, then `worker.evaluate(() => chrome.commands.getAll())` after the worker starts), and update any copy that names the key (welcome step 6, DESIGN §4.5).

### Popup tab views and focus

The popup (`Panel`, `surface="popup"`) shows one of Now, Tasks or Blocking; the view is local React state and the other views are unmounted. Anything that focuses on mount (`TimerControls`, `TaskBreakdown`) re-runs when a tab opens again. Gate such effects on a flag that a tab click clears (`arrived` in `Panel`), and request focus for a control in another view with `requestFocus(name)` after `setView`, because the focus effect only finds elements that are mounted. A toast action must not capture state in a closure: store what it needs as data and build the handler at render time.
