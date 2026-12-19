# Audit: extension/src/features/{auth,blocking,calendar,site-access,focus,buddy}

Read-only audit. Scope is 24 source files (1482 lines) and 23 test files. All file:line refs are under `extension/`.
No file in scope is over 250 lines. Largest: calendar/worker.ts (182), calendar/events.ts (124).

## Lint warnings summary (from lint-warnings.txt, scoped)

Source files:
- auth/google.ts: 1 id-length (`b`, :22). auth/session.ts: 3 id-length (`k`, `v`, :34, :40). auth/worker.ts: 1 max-lines-per-function (`registerAuthHandlers`, :24, ~63 lines).
- blocking/domains.ts: 4 id-length (`i`, `d` :36,:43,:48,:65). blocking/peeks.ts: 4 id-length (`n`, `h`, `d`; :10,:31,:32,:39). blocking/rules.ts: 1 (`i` :45). blocking/worker.ts: 2 (`r` :30, `d` :117).
- calendar/client.ts: 5 id-denylist (`res`, :35-:42). calendar/events.ts: 1 complexity (`parseEvents` :17) + 6 id-length (`v`, `e`; :11,:47,:56,:65,:74,:88). calendar/worker.ts: 1 max-lines-per-function (`registerCalendarHandlers` :119, ~63 lines) + 3 id-length (`e` :84,:92,:164).
- focus/worker.ts: 1 id-length (`e` :76). site-access/origins.ts: 3 id-length (`o`, `m`; :23,:46,:48). buddy/buddy-state.ts: 1 (`s` :20). buddy/visibility.ts: 5 (`x`,`y`,`w`,`h`; :11,:15-:18).
- Total source: ~43 warnings; all are naming except 2 max-lines-per-function and 1 complexity.

Tests (id-length / id-denylist only): auth/worker.test.ts ~20, blocking/worker.test.ts 7, blocking/rules.test.ts 5, buddy/visibility.test.ts 2, buddy/worker.test.ts 2, auth/google.test.ts 2, plus 1 each in session, peeks, calendar/client tests. All are `r`, `e`, `res`-style names.

## 1. Bugs and correctness risks

B1. Calendar is silently disconnected on any transient silent-auth failure. Confidence: medium-high.
- calendar/client.ts:63-65 `requestToken` catches every `launchWebAuthFlow` error (offline, timeout, user not logged into Google) and returns `null`. `getCalendarToken` returns `null` (:99), and calendar/worker.ts:80 and :89 map `null` to `"disconnect"`, which runs `clearConnection()` (:104, :37-45): clears alarms, token and stored events, sets `calendarConnected:false`.
- Result: one offline refresh (every 15 min alarm, or at reconcile after SW wake) permanently disconnects the calendar and the user must reconnect. Only a real 401 after retry should disconnect. Fix: `requestToken` should distinguish "needs interactive consent" from "failed"; map failure to `"skip"`.

B2. Sign-out leaves the calendar connection and Google token in place. Confidence: medium (verified no reference to calendar/googleToken in auth/*).
- auth/worker.ts:74-86 removes Supabase session keys, sets `needsSignIn`, stores FREE_PLAN. `calendarConnected`, `calendar.events` (event titles) and `storage.session.googleToken` remain; the refresh alarm keeps fetching. A second account signing in on the same browser sees the first user's events. Decide whether sign-out should call `clearConnection` (export it); DESIGN §6 should state the answer.

B3. `isSignedIn` and `sessionKeys` read the whole of `storage.local` (`get(null)`) on every gated command. auth/session.ts:33, :39. That payload includes all tasks and history. Perf, not correctness. Fix: keep one `findSessionEntry` helper; Supabase key name is derivable (`sb-<ref>-auth-token`) from `WXT_SUPABASE_URL`, so `get(key)` suffices.

B4. `setFocus(true)` is not idempotent. focus/worker.ts:40-42 resets `startedAt: Date.now()` every call, including when focus is already on (second `focus/set on`). Also order is `setBlocking(true)` (:39) then write `focus` (:40): if the SW dies between, blocking is on with focus off and `manualBlocking` never recorded, so a later `setFocus(false)` cannot tell. Principle 11 (converge after kill). Confidence: medium; the sequence is visible, I did not reproduce it.

B5. `setBlocking(false)` ordering. blocking/worker.ts:83-88 clears peeks, clears the alarm, uninstalls rules, then writes `blockingOn:false`. A kill after rules are removed but before the write leaves `blockingOn:true` with no rules. `settlePeeks` only reapplies when peeks changed (:102), so reconcile does not repair it. Confidence: medium-low (depends on whether reconcile has another repair path; I found none in reconcile.ts).

B6. `showNudge` read-modify-write of `transient` (buddy/worker.ts:8-15) is documented as queue-only, but `onTimerEvent` handlers in calendar/worker.ts:164-181 and focus/worker.ts:76 call it; I did not verify `onTimerEvent` runs inside the queue (the timer module is out of scope). Please confirm in the timer audit. Confidence: low.

B7. `injectBuddy` swallows all errors: site-access/worker.ts:55 `.catch(() => undefined)`. Intended for tabs that cannot be scripted, but also hides real failures. Narrow it or comment why (rule 12).

B8. Untrusted-data casts at the boundary (principle 6):
- auth/handoff.ts:38 `msg as {type?, tokenHash?}` (narrowing from `unknown`; use `in`/typeof checks).
- calendar/events.ts:18, :21 `json as {...}`, `items as RawEvent[]` on the Google response. Items are checked field by field afterwards, so behaviour is safe; the casts are just noise. Rule: parse into `RawEvent` with typeof guards.
- calendar/client.ts:80 `stored[TOKEN_KEY] as GoogleToken | undefined` (storage read, unvalidated; an old-shape token would give `NaN` expiry and always refetch, harmless).
- buddy/panel-dismiss.ts:25, :36 `data as {...}` on `postMessage` data.
- auth/supabase.ts:22-23 `import.meta.env.WXT_* as string`; a missing env var gives `createClient("undefined")` at runtime. plover-env-and-backend skill covers env reads; a single `requiredEnv()` in shared would remove both casts.

## 2. Architecture rule violations

None found in scope.
- No UI/page/content file imports a `worker.ts` from these features (grep of src/ui, src/entrypoints except background.ts). Only `entrypoints/background.ts` imports `features/*/worker`.
- Content script imports from features are only pure modules (buddy/*, site-access/origins, blocking/blocked-copy not content). Nothing in content imports auth/ or calendar/client (grep empty). Token lives in `storage.session` (trusted contexts by default) and Supabase session in `storage.local` with `TRUSTED_CONTEXTS` (background.ts:31-33).
- `CONTENT_SCRIPT_COMMANDS` (worker/sender.ts:3) has 4 entries, none in scope except `buddy/dragHintSeen`.
- Direction smell (not a violation): features depend on each other's worker.ts in a web: focus/worker imports tasks, calendar, blocking, timer, buddy workers; calendar/worker imports buddy and timer workers; site-access/worker imports blocking/worker, while blocking/rules.ts imports site-access/origins. See C6.
- Unqueued state writes: `UNQUEUED_COMMANDS` (controller.ts:20-27) includes auth/*, calendar/connect. In-scope handlers wrap their writes in `enqueue` (auth/worker.ts:18, :80; calendar/worker.ts:123), which is correct. `calendar/connect` handler (calendar/worker.ts:120-133) does `requestToken(true)` unqueued (right, interactive UI) then enqueues the write. OK.

## 3. Dead code (verified by grep over extension/src and tests)

D1. `calendar/free-window.ts` (27 lines): `freeWindow` and `formatUntil` have zero callers in src/ (only tests/features/calendar/free-window.test.ts, 76 lines). No UI shows "You're free until". docs/DESIGN.md:463 describes it as shipped behaviour, so either the doc is stale or the feature was never wired. Also duplicates `MIN_MS` (:4). Delete file + test, fix DESIGN.md:463 (or wire it; owner decision).
D2. `shortenTarget` is exported (calendar/events.ts:95) but used only inside events.ts and its test; `shortenMinutes` + `resolveShorten` (:103, :111) both wrap it and are called only from ui/components/CalendarNext.tsx:84, :96. Three functions for one rule (see section 4).
D3. `injectBuddy` is exported (site-access/worker.ts:44) but used only in the same file (:71). Un-export.
D4. `PEEK_ALARM` exported (blocking/worker.ts:21): used only by tests (1 file) and this file. `NUDGE_VISIBLE_MS` (buddy/worker.ts:4) used only by tests. `CALENDAR_HEADSUP_ALARM` (calendar/worker.ts:33) exported but used only in-file. `CALENDAR_SCOPE` (client.ts:6) exported, used in-file only. `GoogleToken` (client.ts:17), `ExternalMessage` (handoff.ts:8), `MIN_PANEL_HEIGHT` and `PLAYER_HEIGHT` exported with only same-file or test use. `WEBSITE_ORIGINS` exported (handoff.ts:1), used only in handoff.ts. `GATED_COMMANDS` exported (session.ts:5), used only in-file. Un-export (tests that import them for fixtures keep working via literals).
D5. `storageAdapter` exported (auth/supabase.ts:4): used only in one test.
D6. `openWelcome` (site-access/worker.ts:79-81) is not site access; it is called from background.ts:13 on install. Misplaced, not dead.
D7. `BLOCKED_PAGE as "/blocked.html"` casts (blocking/worker.ts:34, :41) are redundant: `export const BLOCKED_PAGE = "/blocked.html"` (rules.ts:4) already has the literal type. Also `as chrome.declarativeNetRequest.RuleActionType` / `ResourceType` casts in rules.ts:50, :55, :60: use `satisfies chrome.declarativeNetRequest.Rule[]` on the array or literal types; they are not needed on string-literal-typed fields in a typed return.
D8. blocking/domains.ts:30 `Object.hasOwn(SHORTHANDS, word)` then `SHORTHANDS[word] ?? null`: the `?? null` is for `noUncheckedIndexedAccess`; use `new Map` to drop both.

## 4. Duplicated logic / general rule instead of special cases

- Calendar event lookups: `nextEvent`, `nextUpcoming`, `conflictDuring`, `breakRunsInto`, `nextHeadsUpEvent` (events.ts:43-91) all do "first timed event where start/end satisfies X"; they differ only in predicate boundary (`end > now`, `start > now`, `start > a && start < b`, `start >= a && start < b`). One `firstTimedEvent(events, predicate)` plus named one-line wrappers removes `!e.allDay` x5. The `>` vs `>=` split between `conflictDuring` and `breakRunsInto` should be a deliberate decision (event starting exactly at the block start counts for break-runs but not for conflicts).
- Shorten rule: `shortenTarget`/`shortenMinutes`/`resolveShorten` (:95-117) compute the same `endBy`. Keep one `shortenTarget` and let CalendarNext derive minutes.
- `MIN_MS = 60_000` is defined in events.ts:93 and free-window.ts:4; `60_000` literals in calendar/worker.ts:66, :154, :155 and blocking/worker.ts:115; `DAY_MS` and `DISMISS_MS` re-derive days. One `shared/time.ts` (`MINUTE_MS`, `DAY_MS`) fits rule 11.
- Heads-up logic is split: `scheduleHeadsUp` (calendar/worker.ts:59-72) and the alarm handler (:147-160) both check `headsUpWanted` and `headsUpMinutes > 0`, then compute `now`/`calendar.events`. The `(headsUpMinutes + 1) * 60_000` slack (:154) is unexplained.
- Session-key detection: `sessionKeys` and `isSignedIn` (session.ts:32-41) both read all storage and filter `SESSION_KEY`.
- Settings-change listeners: three separate `storage.onChanged.addListener` + `isSettingsChange` + `enqueue` blocks (focus/worker.ts:92-98, calendar/worker.ts:161-163, usage/worker.ts:115). A `onSettingsChanged(fn)` in `worker/` would give one listener.
- Blocklist reapply on settings change lives in focus/worker.ts:95, not blocking/worker.ts (wrong owner; the focus module reaches into blocking).
- Error-to-result mapping `error ? { ok: false, error: error.message } : signedIn()` appears 3x in auth/worker.ts:50, :58, :71.
- Origin parsing: `buddyMatches` regexes (origins.ts:23) and `hasHostAccess` regex (:48) each parse the match pattern independently.
- blocked-copy.ts:10-36: three branches repeat `heading: "Blocked while focus mode is on", action: "endFocus"`; a table keyed by state is shorter.
- `cleanBlocklist` re-normalises the whole list on every call: `isBlockedUrl` (domains.ts:43) calls it per tab in `redirectOpenTabs` (worker.ts:45), `withoutPeeked` and `peekDomainsFor` also call it. Normalise once at the settings boundary or once per `redirectOpenTabs`.
- `blocking/set` command handler is in focus/worker.ts:66-74, `blocking/peek` in blocking/worker.ts: one command family split across features.

## 5. Code-style violations (code-style rule numbers)

- R1 (names): 43 source warnings listed above. Also `e` in catch/callback (calendar/worker.ts:84, :92, :164; focus/worker.ts:76; background.ts not in scope), `h`/`s`/`w`/`x`/`y` params. `snap` (player.ts), `cmd` (session.ts:24, in-scope cmd is fine: not denylisted) , `res` (client.ts). Booleans: `dev` (handoff.ts:26) -> `isDevBuild`; `open`, `auto`, `seen` (visibility.ts:26, player.ts:6-7) -> `isOpen`, `isAutomatic`, `wasSeen`; `on` (focus/worker.ts:29, blocking setBlocking) -> `isOn`/`shouldBlock`; `fromTab` (rules.ts:13) -> `isFromTab`; `granted`, `dismissed`, `connected` (bannerState, calendarHintVisible) -> `isGranted` etc. `signedIn()` (auth/worker.ts:17) is a noun for a verb: `completeSignIn`. `peek()` (blocking/worker.ts:109) -> `startPeek`. `gen`/`FetchOutcome` strings "disconnect"/"skip" are fine as a union.
- R3 (one concern): `registerAuthHandlers` 63 lines and `registerCalendarHandlers` 63 lines are not tables of contents: the Google flow (auth/worker.ts:25-51), heads-up alarm (calendar/worker.ts:147-160) and break-collision handler (:164-181) are inline. `setFocus` (focus/worker.ts:29-52) is two functions (`startFocus`, `endFocus`) selected by a boolean. `syncBuddyScript` (site-access/worker.ts:16-42) does uninstall URL + register/unregister. `fetchEvents` (calendar/worker.ts:78-95) is a nested try in try with retry.
- R4 (abstraction mix): `redirectOpenTabs` (blocking/worker.ts:40-60) mixes tab iteration, URL checks, error-message sniffing (`startsWith("No tab with id")`) and logging. `setBlocking` mixes storage, alarms and rule install. `requestToken` builds URL, calls identity, parses fragment, computes expiry inline (client.ts:46-74) and also reads `import.meta.env`.
- R5 (top-down order): calendar/client.ts defines `fetchUpcoming` and `requestToken` above the private `readToken` helper at :78, and `TOKEN_KEY` mid-file (:76). domains.ts mixes exported helpers (`droppedPath` :34 sits between `siteFromInput` and `isBlockedUrl`; `cleanBlocklist` defined after its first use at :43; `STARTER_SITES` mid-file). site-access/origins.ts places `DISMISS_MS` before `bannerState` fine, but `hasHostAccess` helpers are bottom of file.
- R6 (validation as one step): `registerHandler("blocking/peek")` re-validates `domain`/`minutes` types at the handler (blocking/worker.ts:126-127) although `Command` types already say `string`/`number`; either the command boundary parses (preferred) or the types say `unknown`. `normalizeDomain` (domains.ts:5-17) is itself a good named validator.
- R7 (nesting): `fetchEvents` try-in-try-in-catch (3 levels + callbacks); `redirectOpenTabs` for > if > await > catch callback > if (5 levels at :43-58, with a brace-less `if` wrapping a multi-line statement).
- R8 (platform calls in named functions): `browser.alarms.clear/create` inline in decision code at calendar/worker.ts:38-39, :60, :69, :113, :127; focus/worker.ts:48; blocking/worker.ts:76-77, :84. `browser.storage.local.get(null)` inline in session.ts:33, :39; `browser.storage.local.remove` inline in auth/worker.ts:81. `browser.tabs.update/query` inline in worker bodies. Name them: `armHeadsUpAlarm`, `clearSessionStorage`, `readSessionEntries`.
- R9 (folders): none over 8 files. blocking (5), calendar (4), buddy (7: could group `panel-*` into `buddy/panel/` if it grows).
- R11 (constants): `"focus-nudge"`, `"peek-end"`, `"calendar-refresh"` alarm names are per-file (fine). Magic numbers: `maxResults: "20"` (client.ts:32), `32` bytes (google.ts:26), `512` token length (handoff.ts:6), `60_000` (see section 4), DNR `priority: 1` (rules.ts:47).
- R12 (comments): in-scope comments are few and mostly why-comments: origins.ts:16-17 (keep), buddy/worker.ts:6 (keep, queue-only contract), blocking/worker.ts:56 (keep), auth/worker.ts:78 (keep). No restating comments found in scope. The unexplained `+ 1` slack in calendar/worker.ts:154 needs one.
- Principle 5 (data shape): `FocusState` with `on: boolean` + optional `startedAt` / `manualBlocking` (focus/worker.ts:41, :49) is a flag-plus-optionals shape; a union `{on:true,startedAt,manualBlocking}|{on:false}` is what the code already writes, but `focus.manualBlocking === true` (:33) shows the read side re-checks. `PlayerMode`/`blockedCopy` are good examples of the right shape.
- Principle 7 (illegal states): `GATED_COMMANDS: Command["type"][]` (session.ts:5) is a mutable array with `includes`; use `ReadonlySet`. `Peeks = Record<string, number>` unbranded domains.
- Principle 8 (pass-through wrappers): `showDragHint`, `isCloseKey`, `calendarHintVisible` (events.ts:119-124, a negation of two booleans), `isCloseKey` (`key === "Escape"`) are one-liners that add a name only; acceptable under rule 2 but `calendarHintVisible` takes two booleans from the same caller.

## 6. Tests (tests/features/{auth,blocking,calendar,site-access,focus,buddy})

- `as unknown as`: 12 occurrences in 6 in-scope files (auth/session 1, auth/worker 1, blocking/worker 2, calendar/client 4, site-access/worker 2, focus/worker 2), all baselined. calendar/client.test.ts has 4 for fetch/browser mocks: one typed `fetchMock` helper removes them.
- Real-clock sleeps: auth/worker.test.ts:377 `await new Promise((r) => setTimeout(r, 0))` and focus/worker.test.ts:377 `setTimeout(r, 20)` (real 20 ms wait). Replace with `vi.useFakeTimers()` + `await vi.advanceTimersByTimeAsync(...)` or `vi.waitFor`.
- Duplicated setup: calendar/worker.test.ts (565 lines), auth/worker.test.ts (431), focus/worker.test.ts (403) each re-declare `fakeBrowser` reset, `vi.mock("@/features/auth/session")` (calendar test line 3-6, focus and others the same) and clock constants (`T0`, `MIN`). Move to a shared `tests/helpers/worker-fixture.ts` (`signedInWorker()`, `T0`, `MINUTE_MS`). The three test files are over the 400-line soft limit for source and should split by behaviour (calendar: connect / refresh / heads-up / break-collision).
- Pinning internals: calendar/worker.test.ts:`sessionToken()` reads `storage.session["googleToken"]` directly (:17-18) and `fireAlarm` triggers alarms by internal name; these pin storage key and alarm name rather than behaviour. buddy/size.test.ts and panel-height.test.ts test constants/arithmetic that the code under test defines (expected values computed from the same constants, principle 14).
- Missing coverage: no tests call `injectBuddy`, `settlePeeks`, `reapplyBlocking`, `requestToken` directly (covered only through handlers, or not at all); `setFocus` is only covered via handler. B1 and B2 above have no test.
- `free-window.test.ts` (76 lines) tests dead code (D1).

## Proposed cleanup: PR-sized chunks (deletions, bug fixes, reshaping)

P1. Delete dead calendar free-window and trim exports.
- Files: calendar/free-window.ts, tests/features/calendar/free-window.test.ts, docs/DESIGN.md:463; un-export `injectBuddy`, `CALENDAR_SCOPE`, `GoogleToken`, `ExternalMessage`, `WEBSITE_ORIGINS`, `GATED_COMMANDS`, `CALENDAR_HEADSUP_ALARM`, `MIN_PANEL_HEIGHT`/`PLAYER_HEIGHT` if tests permit.
- Risk: low; confirm with owner that "You're free until" is not planned (else wire it instead).
- Verify: `pnpm typecheck && pnpm lint && pnpm test`; grep for each removed symbol returns nothing.

P2. Remove redundant casts and the `= ... ?? null` hack. Files: blocking/worker.ts:34,:41 (`as "/blocked.html"`), blocking/rules.ts:50,:55,:60, blocking/domains.ts:29-30 (Map). Behaviour-preserving; verify with typecheck + blocking tests + `pnpm build`.

P3. Fix calendar disconnect on transient failure (B1) with a failing test first. Files: calendar/client.ts (`requestToken` returns `{ kind: "token" | "needsConsent" | "failed" }` or throws a typed error), calendar/worker.ts:78-95, tests/features/calendar/worker.test.ts (offline silent-auth -> still connected, events kept). Risk: medium; a real revoked consent must still disconnect (keep a test). Verify: new tests + manual: toggle offline in the built extension, wait for refresh alarm.

P4. Sign-out clears calendar and Google token (B2). Files: calendar/worker.ts (export `clearConnection`), auth/worker.ts:80-85, DESIGN §6 note, auth worker test. Needs owner decision first (do users expect calendar to survive sign-out?). Verify: test sign out then `calendarConnected === false` and `googleToken` gone.

P5. Make focus/blocking state changes converge (B4, B5). Files: focus/worker.ts (`startFocus` keeps `startedAt` if already on; write `focus` before `setBlocking`), blocking/worker.ts (`setBlocking(false)` writes `blockingOn:false` first, then removes rules; `reapplyBlocking` from `reconcile`/`settlePeeks` when `blockingOn` and installed rules differ). Risk: medium-high (ordering). Verify: tests that kill between steps by throwing from the second call and re-running reconcile.

P6. Auth session reads: single `readSessionEntries()` helper and key-targeted `get`. Files: auth/session.ts, auth/worker.ts:81, tests. Behaviour-preserving (perf). Verify: session/worker tests.

P7. Naming sweep for lint warnings (rules 1, ~43 source and ~45 test warnings). Mechanical rename in the files listed in the lint summary; no logic change. Do it per feature as three PRs (auth+site-access; blocking+focus; calendar+buddy). Verify: `pnpm lint` count drops to 0 for scope; typecheck; tests.

P8. Shared time constants and one `onSettingsChanged`. Files: new `shared/time.ts` (`MINUTE_MS`, `DAY_MS`), replace `MIN_MS`/`60_000`/`DAY_MS`/`DISMISS_MS` in calendar/{events,client,worker}.ts, blocking/worker.ts:115, site-access/origins.ts:6; new `worker/settings-listener.ts` used by focus/worker.ts:92, calendar/worker.ts:161, usage/worker.ts:115 (usage is outside scope; coordinate with that audit). Verify: tests unchanged.

P9. Calendar events: one `firstTimedEvent(events, predicate)` and a single shorten rule. Files: calendar/events.ts:43-117, ui/components/CalendarNext.tsx:84,:96, tests/features/calendar/events.test.ts. Decide the `>` vs `>=` boundary question and document it with a test. Risk: low-medium; verify events tests plus CalendarNext tests.

P10. Reshape handlers into tables of contents (rules 3, 4, 7, 8). Files: auth/worker.ts (`handleGoogleSignIn`, `toResult(error)` helper), calendar/worker.ts (`onHeadsUpAlarm`, `onTimerEventForCalendar`, `fetchEventsWithRetry`), focus/worker.ts (`startFocus`/`endFocus`, `handleBlockingSet`), blocking/worker.ts (`redirectTab`, `isMissingTabError`, `armAlarm` wrappers), site-access/worker.ts (`registerBuddyScript`, move `openWelcome` to `entrypoints/background` or `features/welcome/`). Behaviour-preserving. Verify: full test suite plus `pnpm e2e` after `pnpm build`.

P11. Move blocklist-on-settings-change reapply from focus/worker.ts:92-98 into blocking/worker.ts (`registerBlockingHandlers`), and move the `blocking/set` handler beside it, leaving focus to own only `manualBlocking`. Low-medium risk; verify with existing focus + blocking worker tests.

P12. Boundary parsing (principle 6). Files: auth/handoff.ts:38, calendar/events.ts:18,:21, calendar/client.ts:80, buddy/panel-dismiss.ts:25,:36, auth/supabase.ts:22-23 (`requiredEnv`), blocking/worker.ts:126 (parse in command layer). No behaviour change except clear failure on missing env. Verify: unit tests for each parser with malformed input.

P13. Tests: fixture + no real sleeps + split big files. Files: new tests/helpers/worker-fixture.ts; replace sleeps at auth/worker.test.ts:377 and focus/worker.test.ts:377; split calendar/worker.test.ts (565), auth/worker.test.ts (431), focus/worker.test.ts (403) by behaviour; remove `as unknown as` where a typed mock helper suffices and lower `scripts/code-rules-baseline.json` with `node scripts/check-code-rules.mjs --update-baseline`. Verify: tests green, baseline counts decrease.

Order: P1, P2, P3 (bug), P6, P4 (after decision), P5, then P7-P13 (P7 last among renames to keep diffs small, or first per feature if conflicts are a worry).
