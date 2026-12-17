# Plover design

**The one design doc for Plover.** Product scope, system architecture, how each feature behaves, and what's planned. It replaces the pivot spec and the per-feature files that used to live in `docs/superpowers/specs/` (deleted 2026-11-07; they're in git history).

**Last updated:** 2026-12-09.

## 0. How to use this doc

- **Before building a feature:** read §1 (scope), §2 (architecture rules) and the section for the feature you're touching. If the feature isn't here, add a short section (or a "Planned" entry in §9) in the same PR as the code.
- **When the design changes, this doc changes in the same PR.** New state, a new message, a new permission or host, a new surface, a change to what the content script receives, or a behaviour change a user would notice: update the matching section. CI enforces this for the load-bearing paths (§8.3).
- **Taste and UI feedback lands in §5.2.** When the user gives feedback about look, feel, intuitiveness or UX, generalise it into an §5.2 interaction principle (not just a one-screen fix) in the same PR. This holds in every session, fresh cloud sessions included.
- **Before calling work done:** review the diff against §2.3 (architecture rules) and §6 (permissions, network, privacy), the same way a reviewer will. The PR template has the checkbox.
- `docs/plans/` holds short-lived implementation plans for agents. A plan is deleted once its work merges; anything worth keeping moves into this doc.

---

## 1. Product

### 1.1 Vision

Plover is a small, cute character that lives in your browser and keeps you company while you work. You tell it what you're about to do and write the steps; it runs a Pomodoro timer, blocks the tabs that pull you away, and keeps an eye on your calendar so a focus block doesn't run into a meeting. It should feel like a work buddy that's alive on the pages you work in, not a dashboard, a planner or a monitor.

**MVP principle: simple, and no AI.** Timer, blocking and focus never call a model, and neither does anything else: the user writes their own task steps (AI step suggestions were removed 2026-12-09 because of the compute cost).

**Why an extension.** Most of the target user's work happens in the browser (Docs, Notion, Overleaf, web IDEs). An extension removes the desktop app, the native bridge and the install friction. (The Electron app was deleted on 2026-10-26.)

### 1.2 Target user

A solo knowledge worker or student on long, self-directed tasks (essays, problem sets, drafts, side projects) who struggles to start and to stay on one thing, and works in a Chromium browser. People who find plain timers and to-do lists too cold to stick with, and respond to a character more than a chart (the Finch / Duolingo / Forest audience).

### 1.3 Character and tone

- Plover is a work buddy: minimalist and cute, expressive through clean motion rather than detail. On web pages it is a small **mini player** in a corner (bottom-right by default) with the buddy's face inside; expanding the player shows the buddy and the **Now** panel. It never blocks the work.
- Encouraging and non-judgmental: drifting off gets a gentle "still on it?", never guilt, streak resets or punishment.
- Art is designed separately. Engineering builds against the animation-state interface `idle | working | focus | break | nudging | celebrating` (`BuddyAnimationState`), so art drops in without behaviour changes. Current art: the locked Plover bird (2026-12-08; `docs/design/plover-bird/`), drawn live in WebGL by `ui/bird/renderer.ts` inside `ui/components/Buddy.tsx`.

### 1.4 Launch

A **public** Chrome Web Store listing (it shows in store search), linked from tryplover.com. Store category: Workflow and planning (under Productivity). Sign-in is required; sign-up is open (the waitlist gate was dropped on 2026-11-05). All Chromium browsers (Chrome, Edge, Brave, Arc); Edge users install from the Chrome Web Store. The manifest `name` is the store title, written for store search ("Plover: Cute Pomodoro Timer, Site Blocker & Focus Buddy"), and `description` is the store summary; `short_name` and the toolbar tooltip (`manifest.default_title` on the popup) stay "Plover". Listing copy: `docs/launch/store-listing.md`.

### 1.5 Scope

**In the MVP:** the in-page mini player (with the buddy) and toolbar popup; task steps the user writes by hand; saved tasks; Pomodoro timer with one check-in per block; site blocking; focus mode; read-only Google Calendar; required sign-in; settings; appearance (light/dark/system).

**After launch (not committed):** gamification that never punishes (streaks, buddy reactions, stats); smarter check-ins ("want me to split this step?"); writing focus blocks to the calendar; Firefox and Safari.

**Non-goals:** a desktop app; AI progress tracking, percentages or goal bars; the stall nudge (dropped 2026-10-19); reading page content, browsing history or screen capture; auto-scheduling; Gmail/Drive/Docs/Classroom/GitHub connectors; anything outside the browser; voice, mobile, teams; cloud sync of tasks.

---

## 2. System architecture

### 2.1 Contexts

```
                 ┌────────────────────────── Background service worker ───────────────────────────┐
                 │  command queue ─▶ handlers (features/*/worker.ts) ─▶ chrome.storage.local/sync  │
                 │  alarms (timer phase end, nudges, calendar, peek end) · DNR rules · CS reg.     │
                 │  Supabase session · Google Calendar API      │
                 └───────▲───────────────────────▲────────────────────────────▲───────────────────┘
       runtime.sendMessage(Command)     storage.onChanged            Port "plover-state"
                         │              (extension pages)           (BuddySnapshot only)
   ┌─────────────────────┴──────────┐            │                            │
   │ Extension pages (trusted)      │◀───────────┘              ┌─────────────┴──────────────┐
   │ popup · in-page panel (iframe) │                           │ Content script (every page)│
   │ options · welcome · blocked    │                           │ draws the mini player in a  │
   └────────────────────────────────┘                           │ closed Shadow DOM; no reads │
                                                                 └────────────────────────────┘
```

| Context | Entry | Does | Never does |
|---|---|---|---|
| **Service worker** | `entrypoints/background.ts` | Owns all state. Runs every mutation through one command queue. Alarms, `declarativeNetRequest` rules, content-script registration, network calls. | Hold state in memory that isn't also in storage (MV3 can suspend it any time). |
| **Content script** | `entrypoints/content/` | Draws the mini player (the buddy's face, time left, play/pause, expand) and its speech bubble; drag to a corner; hide on this site / everywhere; opens the panel iframe. Sends only the commands in the allowlist (`task/startRecent`, `timer/pause` and `timer/resume` from the player's buttons, and `buddy/dragHintSeen`), through `sendCommand`. | Read the page, its URL beyond the hostname for "hide on this site", history, or any secret. |
| **Popup** | `entrypoints/popup/` | The panel (`ui/components/Panel`) with a top bar: **Now · Tasks · Blocking** tabs plus History and Settings icons (§4.14). Works on every page, including those the content script can't reach. | Write state directly. |
| **In-page panel** | `entrypoints/panel/` | Same `Panel` showing only the **Now** view (no tabs; History and Settings icons in its top bar), in an extension iframe (`panel.html`, `use_dynamic_url`) anchored next to the buddy. Being an extension page, it can read storage. | — |
| **Options** | `entrypoints/options/` | Settings, in its own tab (`open_in_tab: true`). | — |
| **Welcome** | `entrypoints/welcome/` | Opens on install: account, sites to block (with site access), pinning. | — |
| **History** | `entrypoints/task-history/` | Finished tasks with steps and focus time (§4.13). Reads state, changes it only through commands. | — |
| **Blocked** | `entrypoints/blocked/` | Where blocked navigations redirect: the buddy above one card with the site, why it is blocked, **Go back**, the end-focus/turn-off action and a timed peek (§4.6). | — |

### 2.2 Data flow

1. **Commands (pages → worker).** Pages call `sendCommand(cmd)` (`shared/messages.ts`); `Command` is a discriminated union and `isCommand` validates it at the boundary. The worker's `dispatch` runs the handler inside `enqueue`, so commands never interleave. Handlers return `{ ok: true } | { ok: false, error }`.
2. **State to extension pages.** Pages read `chrome.storage` directly through `useExtensionState` and re-render on `storage.onChanged`. `storage.local` is set to `TRUSTED_CONTEXTS`, so the content script cannot read it.
3. **State to the content script.** Only through the `plover-state` port (`worker/state-port.ts`), which sends a `BuddySnapshot`: `buddyState`, `nudgeText`, `checkInPending`, `awaitingStart`, `dragHintSeen`, and `clock` (`phase`, `phaseEndsAt`, `pausedAt`, or null when idle or waiting for Start). No task titles, steps, events or tokens; a test asserts it. The content script reads its own **settings** from `storage.sync` (`useSyncedSettings`): corner, size, hidden sites, hide everywhere, theme.
4. **Time.** Nothing ticks in the worker. The timer is a phase plus an end timestamp; `chrome.alarms` fires phase changes, and every surface computes time left from the timestamp (the content-script clock ticks locally once a second). `reconcile()` runs on startup and install/update to settle anything that happened while the worker was asleep and to re-register the content script.

### 2.3 Architecture rules (load-bearing)

Breaking any of these defeats the design. Reviewers check them on every PR.

1. **The worker owns all state** and every mutation goes through the single command queue. Nothing else writes state (the only page-side writes are settings via `updateSettings`, which the worker reacts to).
2. **The content script draws only the mini player (with the buddy) and reads nothing from the page.** It gets the minimum it needs through the state port. Adding a field to `BuddySnapshot` is a design change: update §2.2 and the state-port test.
3. **Secrets never reach the content script** (Supabase session, Google token). Only the worker and extension pages touch them.
4. **`worker.ts` files and `src/worker/*` are worker-only.** UI and page entrypoints never import them (ESLint `no-restricted-imports`). Pages talk to the worker through `@/shared/messages`.
5. **Pure logic is separate and tested.** `features/<name>/*.ts` (not `worker.ts`) and `shared/` are pure, take `nowMs` instead of reading the clock, and are TDD'd under the coverage gate.
6. **Validate at boundaries only:** user input, messages (`isCommand`), Google and server responses, stored data with defaults. Trust internal calls.
7. **A content script may send only the allowlisted commands.** The worker's `onMessage` listener checks the sender (`commandAllowedFrom` in `worker/sender.ts`): extension pages (popup, options, blocked, the in-page panel) may send any command; a web-page content script may send only `CONTENT_SCRIPT_COMMANDS`. Any other command from a content script gets `{ ok: false }` and is not dispatched. A new content-script action must be added to that list on purpose.

### 2.4 Code layout

```
extension/src/
├── entrypoints/   background.ts, content/, popup/, panel/, options/, welcome/, task-history/, blocked/  (thin)
├── worker/        controller (dispatch), queue (enqueue), alarms, reconcile, state-port
├── features/<name>/   pure logic + worker.ts handlers
│     auth · blocking · buddy · calendar · focus · plan · site-access · tasks · timer
├── shared/        types, storage (defaults, get/set helpers), messages, host, reconnect, theme, links
└── ui/            components (Panel, Buddy, TaskBreakdown, SavedTasks, TimerControls, CheckIn, …),
                   hooks (useExtensionState, useBuddySnapshot), tokens.css, base.css, theme.ts
tests/             mirrors src/
```

---

## 3. State and data

### 3.1 Where data lives

| Store | Holds | Why |
|---|---|---|
| `chrome.storage.sync` → `settings` | `Settings` (below) | Follows the user across their signed-in browsers. Capped at ~100 KB total / 8 KB per item, so settings only. |
| `chrome.storage.local` | `LocalState` (below), the Supabase session | Tasks and history stay on this device (hard constraint). 10 MB is plenty: a session is ~150 B, so years of use fit, and `unlimitedStorage` (no install warning) is the fallback if ever needed. |
| `chrome.storage.session` → `googleToken` | Google Calendar OAuth access token | Memory-only for the browser session, not persisted to disk, inaccessible to content scripts. |
| `localStorage` of extension pages | `plover-theme` cache | Lets each page paint in the right theme before React mounts. Convenience only. |

Supabase holds the account, its `profiles` row (plan, Terms agreement, Stripe customer id, §4.16) and, unless the user opts out, the usage events of §4.15 (`public.usage_events`, `docs/analytics/usage_events.sql`); no task, step, site or calendar data. Uninstalling deletes local data.

### 3.2 Types (`shared/types.ts`)

- **`Settings`:** `workMinutes` 25, `shortBreakMinutes` 5, `longBreakMinutes` 15, `blocksPerLongBreak` 4, `focusNudgeMinutes` 15, `headsUpMinutes` 5 (0 = off), `blocklist` [], `buddyCorner` "bottom-right", `buddySize` "medium", `hiddenSites` [], `hideEverywhere` false, `theme` "system", `autoStartWork` false, `shareUsage` true (§4.15). `getSettings` spreads `DEFAULT_SETTINGS`, so new keys need no migration.
- **`LocalState`:** `tasks`, `activeTaskId`, `timer` (`TimerState`: `phase`, `phaseEndsAt`, `blocksCompleted`, `pausedAt`), `phaseStartedAt`, `cycleId` (null when idle), `phasePausedMs` (pause time in the current phase), `sessions` (every phase that ran, see below), `focus`, `blockingOn`, `transient`, `needsSignIn`, `calendar` (`events`, `fetchedAt`), `calendarConnected`, `justFiveUntil` (timestamp or null; used by §9.8), `siteBannerDismissedUntil` (0; epoch ms until which the popup all-sites banner stays hidden), `dragHintSeen` (false; set by `buddy/dragHintSeen` the first time the on-page panel opens, §4.1), `peeks` ({}; blocklist domain → epoch ms until which a timed peek leaves it unblocked, §4.6), `calendarHintDismissed` (false; true once the user closes the home-screen Connect Google Calendar hint, for good), `plan` (`{ plan: "free", checkedAt: 0 }`; the entitlement cache, `plan` is `"free" | "paid"` and `checkedAt` the last successful read of `profiles.plan`; written only by the worker, §4.16), `usage` (`{ outbox, lastOpened }`: usage events not yet sent, capped at 500, and surface → epoch ms of the last recorded open; §4.15).
- **`Session`:** `id`, `taskId`, `phase`, `startedAt`, `endedAt`, `completed`, plus optional `cycleId` (default `id`), `pausedMs` (default 0), `taskTitle` (so deleting a task keeps its stats; old sessions show "Untitled task") and `skipped`.
- **Definitions:** a *session* is one timer phase that ran (work, short break or long break). A *cycle* is one sitting, from starting the timer from idle until it goes idle again (Stop, Save for later, Mark task done); its sessions share a `cycleId`. A _Pomodoro_ is a completed work session. _Focus time_ of a work session is `endedAt - startedAt - pausedMs`.
- **`Task`:** `id`, `title`, `steps` (`{ id, title, done }`), `createdAt`, `doneAt`, optional `parked` (`ParkedTimer`: `remainingMs`, `blocksCompleted`, `parkedAt`) and `lastActiveAt`.
- **`Transient`:** short-lived UI state: `checkInPending`, `checkInTaskId`, `nudgeText`/`nudgeUntil`, `celebrateUntil`, `extendOffer` (used by §9.8), `awaitingStart` (the next work block is waiting for **Start**, §4.5).

Optional fields on stored objects are read with defaults; there is no migration layer (no backwards-compat shims for unshipped data).

---

## 4. Features

### 4.1 The mini player (content script)

- Rendered with WXT `createShadowRootUi` (closed shadow root, max z-index) so page CSS can't break it and it can't break the page. Hidden while the page is fullscreen. It floats over any website, so it paints its own solid surface (cream `#faf6ec` / forest `#2f4236`) with a 1 px sand border and a soft shadow, and pins its colour scheme like the pages do. System font (Lexend is not loaded into pages).
- **Modes** (`playerMode(snapshot)`, `features/buddy/player.ts`), all one pill in the saved corner:
  - **Idle** (no timer), about 100 × 34 px: the buddy's face and **Start**. **Start** sends `task/startRecent`: a block on the active task, else the most recently active open task (with its parked time, through `resumeTaskNow`, as focus mode does), else an anonymous block. It skips the popup's calendar-conflict offer (the content script has no events); the calendar heads-up still fires. If the command is refused (for example signed out) the panel opens instead.
  - **Running / break / paused**, about 204 × 44 px: face, time left (whole minutes as "18 min", seconds in the last minute; tabular figures) with the phase under it ("Focus", "Break", "Paused"), a filled **Pause**/**Resume** icon button (sage for work, a lighter sage `#a8c9b3` in dark mode so it keeps 3:1 against the forest pill; ink for breaks) and an **Open Plover** expand icon button. Paused shows the time at 60% opacity. Skip and Stop live only in the expanded view.
  - **Hit areas:** the face, **Start** and the icon buttons are drawn smaller than 44 px but each takes clicks over at least 44 × 44 px (the face button is 44 px with negative margins around a smaller clipped circle; **Start** and the icon buttons use a transparent `::before`). The gaps between controls keep these areas from overlapping.
  - **Waiting for Start** (after a break): face, **Start next block** (`timer/resume`) and the expand button.
- **Expand:** clicking the face or the expand button toggles the in-page panel (the **Now** view, which shows the buddy: large when idle, in the timer card's corner while running) and a small menu: **Hide on this site** (adds the hostname to `hiddenSites`; the filled, primary chip, since hiding one site is the likelier intent) and **Hide everywhere** (outlined, secondary). Both are undone in Settings. The first time the panel opens, a one-time hint above the chips says "Drag me if I'm in the way", because nothing else tells a user the player can move. The content script sends `buddy/dragHintSeen` (worker sets `dragHintSeen` in local state) and learns the flag from the state-port snapshot (`BuddySnapshot.dragHintSeen`), so it writes no storage itself; the hint stays until that open ends, then never returns (`showDragHint`, `features/buddy/visibility.ts`). Plover never moves the player away from page widgets on its own: that would mean reading the page (§2.3). The panel is an iframe, 320px wide; its height follows its content up to the space beside the player's corner; it never scrolls sideways and shows no scrollbars.
- **Opens by itself:** when a check-in becomes pending or a nudge appears while the page is open (`needsAttention`), the panel expands by itself; when that ends (answered, or the nudge times out) a panel opened this way collapses again. A panel the user opened stays open (`followAttention`, `togglePanel`). The first snapshot after a page loads is only a baseline, so opening a new page during a pending check-in shows the bubble instead of popping the panel.
- **Drag** the face to move; the player snaps to the nearest corner (`nearestCorner`), saved as `settings.buddyCorner`. Pause, Start and expand never start a drag.
- **Size:** Settings → **Where Plover appears** → **Size on pages**: Small, Medium (default) or Large, stored as `settings.buddySize` in `storage.sync`. It scales the whole player (`PLAYER_SCALE` 0.85 / 1 / 1.25, CSS `zoom`); the speech bubble and menu keep their size. The in-page panel's offset follows the running player's height (`panelOffset`, `features/buddy/size.ts`).
- **Closing the panel:** clicking the face or expand button again, **Escape** (pressed on the page or inside the panel) or a click anywhere outside the player and panel closes it. While the panel is open the content script listens on `window` (capture, removed on close) for `keydown` (reads only `event.key`) and `pointerdown` (reads only `event.composedPath()` to test containment in the player host and panel iframe; never prevents the click, so the page still gets it). The panel page posts `{ type: "plover/panel-close" }` to its parent on Escape; the content script acts on it only when `event.source` is the panel iframe's window. The panel page also posts `{ type: "plover/panel-height", height }` (its root element's height, via `ResizeObserver`); the content script accepts it under the same `event.source` check, only for a finite positive height, and sizes the iframe to `panelHeight(height, window.innerHeight)` (min 200px, max the viewport space beside the player), re-applied on window `resize`. Reading `window.innerHeight` is layout, not page content. Pure rules in `features/buddy/panel-dismiss.ts` and `features/buddy/panel-height.ts`.
- **Keyboard:** every control is a real `<button>` with a visible focus ring. The face is `<button aria-label="Open Plover" aria-expanded>`: Tab focuses it first, Enter or Space opens the panel and menu, Escape closes it and focus stays on the player. Opening is handled only in the button's `click`; pointer handlers just track the drag and a drag suppresses the click that follows, so a mouse click toggles once and a drag never opens. The time is a `role="timer"` with a full label ("Focus block, 18:00 left").
- **Speech bubble** (only while the panel is closed): the focus nudge text or "Which step did you finish?" while a check-in is pending. Clicking opens the panel.
- **Animation state** of the face comes from `deriveBuddyState` (`features/buddy/buddy-state.ts`): celebrating > nudging (nudge or check-in) > focus/working (work phase) > break > idle. The face uses the bird's `face` placement (head framed to fill the clip circle, §5.1).
- **Commands:** the worker accepts any `Command` from its own extension's contexts; the player uses only `task/startRecent`, `timer/pause`, `timer/resume` and `buddy/dragHintSeen` (`CONTENT_SCRIPT_COMMANDS`). The snapshot carries `dragHintSeen`.
- Visibility: `isBuddyVisible(url, settings)`; only http(s) pages, not hidden everywhere or on this site.

### 4.2 Site access

Installing asks for **no** site access (no "read and change all your data" warning). Host access to all sites is an **optional** permission (`optional_host_permissions: ["<all_urls>"]`).

1. **Welcome page** (opened on `onInstalled` reason `install`) asks once for all sites from a click (user gesture required): the **Allow and continue** button of the Block distractions step (§4.12), shown only when sites are picked and access is not granted.
2. **Runtime registration.** The content script isn't in the manifest; `syncBuddyScript()` registers it with `scripting.registerContentScripts` for the granted origins (`buddyMatches`), on install/update/startup (`reconcile`) and on `permissions.onAdded/onRemoved`, and `injectBuddy` injects it into tabs already open.
3. **Popup banner.** While `<all_urls>` isn't granted, the popup shows "Plover isn't on your pages yet." above the task input with **Show Plover on all sites** (permission request from the click), **Just this site** (the per-site request, only when the current tab can have one) and a **×** that sends `siteAccess/dismissBanner`, hiding the banner for 7 days (`siteBannerDismissedUntil`). The pure `bannerState(granted, dismissedUntil, now)` in `features/site-access/origins.ts` decides. It follows `permissions.onAdded/onRemoved`, so it disappears once access is granted and the worker registers the script.
4. **Per-site fallback.** While the banner is hidden (dismissed) and all sites aren't granted, the popup offers "Show Plover on this site" (exact host). The banner replaces it while showing.
5. **Settings.** The **Where Plover appears** section has a **Show Plover on all sites** switch that requests `<all_urls>` when turned on and removes it when turned off (following `permissions.onAdded/onRemoved`), next to **Hide the buddy everywhere** and **Sites without the buddy**.
6. **Pages no extension can draw on:** `chrome://`, the Web Store, the new-tab page, the PDF viewer, other extensions' pages. The popup is the fallback there.
7. **Blocking and access:** see §4.5.

Chrome's own extension page shows only per-site toggles for optional permissions, so "all sites" can only be granted from inside Plover (the welcome page, the popup banner and Settings).

### 4.3 Task steps

1. The user types a task in the popup or panel ("Write the intro of my history essay").
2. **Add steps** (the secondary action, also available with Enter in the title box) opens the steps editor with one empty step focused. **Start timer** (the moss primary next to it) skips steps: it saves a task with no steps, makes it active and starts a work block at once (same calendar-conflict check as **Start**). Both buttons look enabled while the title is empty; pressing either then focuses the title box and says "Type what you're working on first." They are disabled only while busy. Nothing leaves the device: there is no model call, and steps are always written by hand.
3. Steps are fully editable (edit, reorder, delete, add), then **Start** saves the task (`task/save`), makes it active and starts a work block, while **Add to list** (a plain button next to **Start**, disabled under the same conditions) only sends `task/save` and resets the editor to empty: no active task, no timer, no `parked`, so the task shows in **Your tasks** and **Start** starts a fresh block. Keyboard entry: the popup focuses the title box when it opens idle (unless something else, such as the Undo banner, already holds focus); Enter in the title box runs **Add steps**; Enter in a step adds and focuses the next step (nothing if the last step is empty); **Add step** focuses the new step; Ctrl/Cmd+Enter starts (as does Enter in the steps form; neither adds to the list). Accessibility: "What are you working on?" is the task input's `<label>`; **Add steps** focuses an empty Step 1; step buttons are named per row ("Move step 2 up", "Delete step 2: <title>"); "Your tasks" and the running task title are `<h2>`s.
4. **Steps are optional.** A task with no steps is valid (**Start timer**, or delete every step), and empty steps are dropped on save.
5. Steps are ticked by hand (`step/toggle`). Ticking the last step plays the celebration and sets `doneAt`; the block keeps running until the user stops it (see §9.2 for the planned wrap-up).

### 4.4 Saved tasks

Every task is kept, with its steps and its place in the timer.

- The popup's **Tasks** view shows **Your tasks** (filled by **Start**/**Save for later**/**Add to list**) (open tasks, most recently active first) with, for a task with steps, a small step ring (38 px, done/total as "1/4" in its centre, filled with `--color-progress-fill`; `role="img"` named "1 of 4 steps done") left of the title and "Next: <first open step>" under it ("All steps done" when none is open; a task without steps shows only its title), a sage time pill (`.plover-saved-time`: time left in a parked block, "25 min block" before it starts), **Resume** or **Start**, and a ⋯ icon button that opens a menu (**Mark done**, **Delete** as a danger button, with a 5-second **Undo**). The compact action says **Resume** for a parked timer and **Start** for a fresh block. The list is one card (`.plover-card`) titled "Your tasks · N" (open tasks), and dashed dividers separate the task rows (`.plover-saved-task`), each with its title at medium weight (16 px) and the next step in 14 px. The Pomodoro block number and the parked day are not shown here. A task title wraps to at most two lines (full title in a tooltip); in a list narrower than 340px (container query) the time, the action and ⋯ move to a line under the title. The same two-line wrap applies to the title in the Done and Deleted toasts. With no open task the view shows an empty state (buddy, "No saved tasks yet." and, while the timer is idle, a secondary **Add a task** that opens the Now view and focuses the task box). **Resume** opens the Now view. Finished tasks live on the History page (§4.13); the top bar (§4.14) shows a **History** icon button once any focus time is recorded or any task is done.
- **While running:** both task actions sit in the timer card, under the Skip / Pause / Stop row (§4.14). **Save for later** parks the task. **Stop** parks too (stopping never throws time away). **Mark task done** (work and break phases) finishes the task: it sets `doneAt`, stops the timer through `stopAndPark` (which ends focus and blocking, as **Stop** does) and makes the buddy celebrate. Back on the idle screen, a toast `Done: "<title>"` (announced through the panel's polite status region) offers **Undo** for 5 seconds (the same toast follows **Mark done** in the ⋯ menu); Undo sends `task/reopen`, which clears `doneAt` and returns the task to **Your tasks** without restarting the timer. The toast (`ui/components/Toast.tsx`, §4.14) is Panel UI state, not worker state, and is the same for the Done and Deleted offers. **Undo** (on either toast) opens the Tasks view, announces `Restored "<title>".` in the panel's polite status region and moves focus to that task's **Resume** or **Start** once the restored task renders. Answering the check-in (a step or **None yet**) announces `<step> done. Next: <next open step>.` (no `Next:` when none is left) or `Check-in skipped.`, replacing the stale phase text, and moves focus to the timer's **Pause**/**Resume** button while the timer runs, or to the "What are you working on?" box when the timer is idle (no timer controls exist then). Both are Panel UI state: a one-off announcement cleared after about 5 seconds or by the next timer phase or pause change (an identical repeat is cleared and re-set so it is announced again), plus a pending focus target applied when its element exists and dropped at the next worker state change if it never appeared.
- **Parking** (`parkedFrom`): a work phase saves its time left (measured at `pausedAt` when paused); under 30 s saves nothing; a break saves a full work block but keeps `blocksCompleted`. An overdue phase is settled first (`settleOverdue`).
- **Resume** (`task/resume`): parks the current task if any, then starts a work block ending at `now + remainingMs` with the saved cycle position. A calendar conflict triggers the same "shorten or start anyway" offer as starting.
- A pending check-in stays tied to its task (`checkInTaskId`) even after switching.
- Commands: `task/park`, `task/resume`, `task/markDone`, `task/reopen`, `task/delete`, `task/clearDone`, all sign-in gated (except park). Pure logic in `features/tasks/parking.ts`.

### 4.5 Pomodoro timer and check-in

- Defaults 25 / 5 / 15, long break after every 4 work blocks; all configurable. On the free plan the work length is 15 or 25 minutes; any other setting runs as 25 (§4.16). Start, pause, resume, skip, stop from the panel or popup.
- **State machine** (`features/timer/machine.ts`, pure): `startTimer`, `tick`, `pauseTimer`, `resumeTimer`, `skipPhase`, `stopTimer`, `delayPhase`, `remainingSeconds`. `startTimer` accepts `endBy` (shortened block) and `blocksCompleted` (resume). Transitions emit events; `bookkeep()` records a session for every running phase that ends (breaks too, with `completed` true only when it ran to `phaseEndsAt`), manages `cycleId` and `phasePausedMs`, and sets the check-in. Skip is told apart by a `reason` the `timer/skip` handler passes (no event distinguishes it). Pause time is added to `phasePausedMs` on resume and excluded from focus time. A phase cut short after under 1 s (e.g. Stop right as a block ends, which settles into a break first) isn't recorded.
- **Timer card** (`ui/components/TimerControls.tsx`, the first card of the Now view on the popup and the in-page panel, above the task card so the controls stay above the fold, except while a check-in is pending, when the task card with the check-in comes first): a progress ring (inline SVG, 136 px in the popup, 148 px in the panel) around the remaining time (sized from the ring, `--ring-size` × 0.22, so it stays inside the inner circle at any ring size; tabular figures) with the phase under it: "Focus", "Short break", "Long break", "Paused", or "Ready for the next block?" while waiting for **Start**. The track is `--color-ring-track` (`#e6dece` in light; `#4e5b4d` in dark, lighter than the card so the band never merges with the centre) and the centre is the card colour; the fill is `--color-progress-fill` for work (sage `#55745f` in light, lighter sage `#a8c9b3` in dark, both at least 3:1 against the card and the track) and ink for breaks (never amber); paused draws the fill as short dashes instead of a solid arc; waiting shows an empty ring. Fill comes from the pure `phaseProgress(timer, { phaseStartedAt, phasePausedMs }, now)` (`features/timer/progress.ts`): elapsed share of the block's real planned length (`phaseEndsAt − phaseStartedAt − phasePausedMs`), frozen at `pausedAt`, clamped 0 to 1, so a block shortened to end before a meeting fills from empty to full over its own length. The ring tweens (1 s linear) only when `prefers-reduced-motion` is not set, and has `role="progressbar"` with `aria-valuetext` like "12 minutes left of focus". In the in-page panel the controls sit under the ring; in the popup they sit to its right to save height (the `.plover-timer-side` column). One centred row: **Skip** (outlined icon, hidden while waiting), the round **Pause**/**Resume**/**Start** button (filled icon; 54 px in the popup so the row fits inside the card's padding) and a third outlined icon: **Mark task done** (a check) while a task is active and no check-in is pending, otherwise **Stop**. With a task, Stop would only park it, which **Save for later** (a secondary button below the row) already does, so the row offers the one action that differs. The bird peeks over the card's top edge from behind it (head and shoulders above the card, near the right; `placement="peek"`, §5.1), in the popup and the in-page panel. The bird is drawn behind the card, so only the part above the card's edge shows.
- **Alarms** fire at `phaseEndsAt`; nothing ticks.
- **After a break the timer waits (#546).** When a break ends, the next work block does not count down until someone presses **Start**; otherwise an unattended timer would run blocks all weekend and fill History with hundreds of "Pomodoros". The block is represented as the work phase **paused at its start** (`pausedAt = now`, `phaseEndsAt = now + workMinutes`), so the existing resume path starts a full block whenever **Start** is pressed (`timer/resume`, no new command). `tick(state, config, now, { waitForStart })` takes the flag; the worker passes `!settings.autoStartWork || transient.checkInPending || <the ending break is a long break>` from the alarm, `settleOverdue` and `reconcileTimer`, so waking up late also lands in the waiting state. `transient.awaitingStart` (set in `applyTransition` when a break ends into a paused work phase, cleared by anything that leaves it) tells the views to show "Ready for the next block?" and **Start** instead of Paused and **Resume**; it lives in `Transient` rather than `TimerState` so `machine.ts` stays unaware of UI. Only break-to-work waits: a block ending still starts the break, and **Skip** on a break (someone is there) starts the block at once.
- **Start the next block automatically** (Settings, `settings.autoStartWork`, default off): the block starts straight after a break, except when the previous block's check-in is still unanswered, because then nobody is there, and always after a long break. The check-in guard only applies to tasks with an open step, so the long-break stop caps an unattended run at one set of blocks (`blocksPerLongBreak`). A block that starts this way while the worker was asleep begins at wake-up, so at most one extra block is recorded.
- **History stays correct while waiting:** the break is recorded completed at its scheduled end; a waiting block that is stopped or skipped records nothing (zero length, under 1 s); **Start** resets `phaseStartedAt` to now and `phasePausedMs` to 0, so the block's start time and focus time (`endedAt - startedAt - pausedMs`) exclude the wait. The phase alarm is cleared while waiting.
- **Long tasks scroll their steps (#606).** In the running view the step list is its own scroll region (thin scrollbar, no edge fade, current step in bold): in the in-page panel it is capped at 30% of the viewport height, in the popup it fills the height left in the fixed 600 px frame, and the NOW step is scrolled into view when it changes, so the timer and **Pause**/**Skip**/**Stop** stay in the frame.
- **Check-in:** at the end of each work block, "Which step did you finish?" in the panel and the buddy's bubble; answering ticks that step on the task the check-in belongs to. While it is pending, the check-in replaces the task's step list in the running view (the task title stays, as a small eyebrow above the question; **Mark task done** is hidden), so each step shows once, and that card moves above the timer card so the question is the first thing seen. In the popup's fixed frame the check-in's steps scroll inside that card (**None yet** stays below them), and the **Focus mode** card is hidden until the check-in is answered, so at least two steps show. It only appears when the block's task has an open step (`hasOpenStep`, computed in `applyTransition`); an anonymous block or a task with every step done gets none. If no page with the buddy is visible, a system notification carries it.
- **Announcements and focus:** the panel keeps an always-mounted visually hidden `role="status"` region (`.plover-sr`) that announces phase changes ("Focus block started", "Short break started", "Ready for the next block", "Paused", "Resumed"; never clock ticks). The check-in heading takes focus when it appears (if the document has focus; otherwise a `role="alert"` announces it), and **Start** moves focus to **Pause**.
- **Toolbar badge** shows the minutes left (`features/timer/badge.ts`); it is empty while waiting for Start.
- Keyboard shortcut **Alt+Shift+O** opens the popup (`_execute_action`; users change it at `chrome://extensions/shortcuts`).

### 4.6 Site blocking

- A blocklist of domains in settings. The input is forgiving (`siteFromInput`): "youtube" → youtube.com, `yt`/`fb`/`ig`/`insta`/`x` shorthands, full URLs → their domain. Blocking is per domain (subdomains included, no page-level blocking): the `BlockList` field (Settings and the popup's Blocking view) says "Blocks the site and its subdomains.", and when a path, query or hash is dropped the status says "Added github.com: the whole site (Plover blocks by domain, not by page)" (`droppedPath`, #607).
- While blocking is on (during focus mode, or turned on by hand), `declarativeNetRequest` dynamic rules (`features/blocking/rules.ts`) block those domains. Manual blocking stays on until explicitly disabled. Focus records any pre-existing manual choice in local `focus.manualBlocking` and only removes blocking it started itself. Older active sessions without this flag retain their previous behavior. On the free plan only the first 3 entries of the list (list order) are enforced: rules, open-tab redirects and peeks use `enforcedBlocklist(plan, blocklist)`; the rest stay on the list, locked (§4.16).
- **Redirect vs plain block:** a redirect to the calm blocked page needs host access to the site; without it the rule is a plain block (Chrome's error page). Adding a site in Settings requests access for that domain so it gets the blocked page. That grant doesn't put the buddy on the site (the buddy ignores subdomain-wildcard origins).
- The redirect carries the requested URL in the blocked page's hash (`blocked.html#<url>`, DNR `regexSubstitution`; open tabs get the same when blocking turns on) so the page can name the site and offer to continue after focus ends (#525). The page shows the site's host above the heading while it's blocked and, once blocking is off, a **Continue to <host>** link to the original URL. `blockedDestination` only accepts http(s). The URL stays in that tab; nothing is stored.
- The blocked page's wording matches what blocking actually does (`blockedCopy`), and never promises an unblock that won't come. Focus mode keeps blocking on through breaks, so: "Blocked while focus mode is on" during a work block (with "Next break in mm:ss" as information, not an unblock) and when the timer is paused or idle; "Still blocked: focus mode is on" during a break; "Blocked until you turn blocking off" when blocking was turned on by hand (the button sends `blocking/set` off instead of `focus/set` off) (#545).
- **Blocking view (popup):** the **Blocking** tab holds one card titled "Blocked sites": the **Block sites now** toggle (replaced by "Focus mode is on, so these sites are blocked." while focus mode runs), then `ui/components/BlockList.tsx`, the same component the Settings page uses for **Blocked sites** and **Sites without the buddy**. In order: the user's list (rows of a domain and a secondary **Remove** button), then the hint "Blocks the site and its subdomains.", then an add field (placeholder "example.com") with **Add**; a **Block <domain>** row for the active tab (`browser.tabs.query` under `activeTab`; `currentTabDomain`, hidden when the tab is not http(s) or the site is already blocked); and suggestion chips (`suggestedSites`: youtube.com, reddit.com, x.com, instagram.com, tiktok.com, facebook.com, minus the ones listed). An empty list shows one secondary pill button above the add controls: the bird's face in a 32 px circle (`placement="face"`, as on the web-page mini player) and "No sites blocked yet."; it focuses the add box. Adding sites never turns blocking on: the **Block sites now** switch stays off until the user turns it on (`blocking/set`). The popup saves `blocklist` through `updateSettings`, the path Settings uses, and the focus worker re-applies the rules on the storage change. Unlike Settings, adding here does not request site access (a permission prompt could close the popup), so a site added here gets Chrome's plain error page until access is granted in Settings (**Allow** in the popup is still planned, §9.3). The in-page panel has no Blocking view; it keeps a **Block sites now** toggle in the focus card once the blocklist has a site.
- **Blocked page layout:** a v8 room (§5.1 Full pages) centred on the sand, max 440 px: the standing bird on the wall with its feet on the floor edge, and one card on the floor. While blocking is on, the buddy is always the `nudging` state (wave, open eyes: "still on it?"), not the state derived from the timer, so a blocked visit never shows a sleepy buddy (#614). The page leads back to work (#605): the site's host, the `blockedCopy` heading, `You were on: <task> · <first open step>` (no ` · step` when none; nothing without an active task), "Next break in mm:ss" as an information line, then full-width actions. First the primary (moss) **Back to work** (`history.go(-1)`; when Plover redirected a tab that was already open, the worker adds a `from=tab&` marker to the hash (`blockedPageFor(..., true)`, read back by `redirectedFromTab`; `blockedDestination` skips it) because the blocked site is still one entry back, so it uses `history.go(-2)`; when the tab has too little history for that it reads **Close tab** and closes the tab with `tabs.getCurrent` + `tabs.remove`, which need no permission). Then the escape hatch (**End focus early** / **Turn blocking off**) as a secondary button that opens an inline confirm in its place: "This stops your block and unblocks all sites.", **End focus** / **Turn blocking off** as a danger button and **Keep going** as a secondary button. The command is sent only after the confirm; focus moves to **Keep going** and returns to the trigger on cancel. Then the peek button. After blocking ends the same card says "Focus is over — you're free to go." with **Continue to <host>** as its primary action.
- **Timed peek:** only when the page has a destination URL. **Open for a few minutes…** (a secondary button with a quieter border, last in the card) opens a modal `<dialog>`: "Open <host> for a few minutes?", "Plover blocks it again when the time is up.", a − value + stepper (1–15 min, default 5, `clampInput`), primary **Open for N min** and **Cancel**; Escape closes it and focus returns to the trigger. It sends `blocking/peek { domain, minutes }` with the page's host. The worker ignores it (`ok: false`) unless `minutes` is a whole number 1–15 (`isPeekMinutes`), blocking is on and the host matches the blocklist; it then stores every matching blocklist entry in `local.peeks` with `until = now + minutes`, rebuilds the DNR rules without the peeked domains (`buildRules(..., peeked)`) and arms one `peek-end` alarm at the earliest `until` (`nextPeekEnd`). The page then replaces itself with the URL (`location.replace`), so the blocked page is not left in the tab's history. When `peek-end` fires, and in `reconcile` on startup (`settlePeeks`), expired peeks are dropped (`activePeeks`), the rules are rebuilt and open tabs on those sites are sent to the blocked page as when blocking turns on; re-applying blocking for any other reason keeps active peeks open. Turning blocking off clears `peeks` and the alarm. No daily cap. Pure helpers are in `features/blocking/peeks.ts`.
- The extension never records visited sites; it only installs rules. Tabs already open on a blocked site are blocked on their next load.

### 4.7 Focus mode

One switch: starts or resumes the timer on the current task (when the timer is idle it calls `startRecentNow`, shared with the mini player's `task/startRecent`: with no active task it picks up the most recently active open task through `resumeTaskNow`, the same path as `task/resume`, using its parked time and honouring `endBy`; with no open task it starts an anonymous block), turns blocking on for the session, puts the buddy in `focus` (quieter: only the timed "still on it?" nudge every `focusNudgeMinutes`, and the check-in), and warns about a calendar conflict. Ending focus stops its nudges and preserves independently enabled manual blocking.

While it is off, a muted line under the switch says what it does ("Runs the timer, blocks your sites and keeps me quiet."), wired as the switch's `aria-describedby` (#610).

### 4.8 Calendar (optional, read-only)

- Google Calendar, `calendar.readonly`, primary calendar. OAuth with `chrome.identity.launchWebAuthFlow` (implicit token, works in every Chromium browser; `getAuthToken` is Chrome-only).
- Events refresh every 15 minutes (alarm) into `local.calendar`; the panel shows the next event.
- Starting or resuming a block that would overlap an event offers **Shorten to N min** (the whole minutes until 1 minute before the event, `shortenMinutes`; the line above names the event) or **Start anyway** (`conflictDuring`, `ConflictOffer`). From the Focus mode toggle the offer renders directly under that row, scrolls into view and takes keyboard focus on its first button; it is a labelled alert (`Calendar conflict with <event>`).
- During any running work block (focus or not), a heads-up `settings.headsUpMinutes` (5 or 10, default 5; 0 turns it off) before an event: the buddy's bubble, "<event> starts in N min". N is the remaining time at delivery, rounded up to whole minutes. `scheduleHeadsUp` requires the calendar connected and focus on or an unpaused work phase; it re-runs on `phase-started`, `resumed` and `stopped` timer events, when focus turns off and when settings change, and the alarm handler re-checks the same gate.
- When a work block ends and the next non-all-day event starts before the break would end (`breakRunsInto`), the worker parks the task (`stopAndPark`, as **Save for later** does) instead of starting the break, and the buddy says "<event> is next. Saved for later." The check-in for the block that just ended is kept: it stays pending and its notification is re-sent, because the park's `stopped` event clears it. It runs as a timer-event listener inside the command queue, so it never re-enqueues.
- While not connected, the idle home (popup and panel) shows one line under the Focus/Block rows: "See meetings next to your blocks · Connect Google Calendar". **Connect Google Calendar** sends the same `calendar/connect` command as Settings (the worker runs the OAuth flow, so it survives the popup closing). **×** sends `calendar/dismissHint`, which sets `calendarHintDismissed` for good. `calendarHintVisible(connected, dismissed)` in `features/calendar/events.ts` decides; connecting hides it.
- Nothing is written to the calendar.

### 4.9 Accounts and auth

- Sign-in is required (Supabase: Google OAuth or email/password; open sign-up). Every sign-in refreshes the plan and sign-out resets it to free (§4.16). Gated commands (`GATED_COMMANDS` in `features/auth/session.ts`) refuse with a sign-in prompt while `needsSignIn`.
- Google sign-in in the extension uses Plover's own Google client (`WXT_GOOGLE_CLIENT_ID`, the one Calendar uses) via `launchWebAuthFlow` with `response_type=id_token` and a SHA-256 nonce (`features/auth/google.ts`), then `signInWithIdToken`; so the consent screen names Plover's Google project, not `<ref>.supabase.co`. The client ID must be in Supabase's Google provider "Client IDs" list.
- The sign-in UI (`ui/components/SignIn.tsx`, used by the popup, panel and welcome step 1) has two modes behind a segmented switch, **Create account** and **Sign in** (a `tablist`: arrow keys, Home and End switch modes, roving tabindex, `ui/tab-keys`), and each mode has its own heading, line and main button: "Hi, I'm Plover" / "Make a free account so I can keep your tasks and settings safe." / **Create account**, and "Welcome back" / "Sign in to pick up where you left off." / **Sign in**. The welcome page opens in Create account; the popup and panel open in Sign in. The form is always open: **Continue with Google**, a quiet "or" divider, email, password, the main button, then one line "Prefer the website? Continue on tryplover.com", which opens `/connect` in a new tab (the handoff below). Switching mode keeps what the user typed and clears errors. The re-sign-in banner in the panel shows the form without the heading. On the signed-out popup and panel the buddy is shown awake (`working`) and smaller, and the History and Settings icons are hidden in the top bar.
- The Supabase session lives in `storage.local` (worker and pages only). The extension makes no Plover-backend calls today; the session gates commands and is the identity for the upcoming paid plan.
- **Website handoff.** tryplover.com `/connect` signs the user in on the website, gets a one-time Supabase magic-link token hash from its `extension-handoff` Edge Function (no email is sent) and sends `{ type: "plover/handoff", tokenHash }` to the extension via `runtime.sendMessage`. The worker's `onMessageExternal` listener accepts it only from `https://tryplover.com` (dev builds also `http://localhost:5173`; exact origin match), validates the shape (`features/auth/handoff.ts`: hash is 1-512 chars of `[A-Za-z0-9_-]`) and dispatches `auth/handoff`, which calls `verifyOtp({ token_hash, type: "magiclink" })` to create the extension's own session and clear `needsSignIn`. `auth/handoff` is not gated. `{ type: "plover/ping" }` replies `{ ok, signedIn, version }` so the page can tell "installed" from "not installed or too old". Untrusted senders and malformed messages get no response. The website's tokens are never shared: Supabase rotates refresh tokens and revokes the session on reuse, so two clients cannot hold one session; the hash works once and expires.
- The extension ships only the **publishable** Supabase key. The service-role key and the Google client secret never go in the extension or its build secrets.

### 4.10 Appearance

`settings.theme`: **System** (default) / **Light** / **Dark**. Tokens in `ui/tokens.css` use `light-dark()`, and `:root[data-theme]` pins the scheme. Each page calls `applyStoredTheme()` before mounting (no flash) and `useExtensionState` applies changes live. The content script pins the mini player's and bubble's scheme the same way inside its shadow root. Light is the cream palette; dark is the forest-green inverse. Both pass WCAG AA.

### 4.11 Settings page

Opens in its own tab (`entrypoints/options/main.tsx`) in the v8 room (§5.1). The body is the sand; each section is its own page: the URL hash picks it (`#focus` by default, `#blocking`, `#appears`, `#calendar`, `#appearance`, `#shortcut`, `#account`; unknown hashes show Focus), only that section's card is shown, and the rest are `hidden`. The list of section links (Fredoka 16, wood-plank chip on hover/focus) is always visible and marks the current link with `aria-current="page"` and a moss chip: a sticky list on the sand at the left from 900 px wide, a wrapping row of chips above the room below that ("every destination is visible"). Changing section scrolls to the top, moves focus to the card title and sets the tab title to "<Section> · Plover settings"; reload and Back keep the section. The room (max 640 px) has the heading "Settings" on the wall with the floor edge just under it; each section is a `.plover-card` on the floor with a sentence-case `.plover-card-title`. Rows are label left, control right, at least 56 px tall, separated by a 2 px dashed `--color-border-decorative` line, with the title in Fredoka 17 and help text in 13 px secondary. Switches are the popup's `.plover-toggle` (the whole row is the label; `role="switch"`); steppers are 40 px cream ink plates with minus/plus icons around a borderless Fredoka 18 value; segmented controls are one ink pill with 2 px separators and the selected segment in moss (`--color-action-brand-bg`/`--color-text-on-brand`). The `#blocked-sites` hash opens Blocking and focuses its input. Sections in order:

- **Focus:** stepper rows (− value + with a unit; the − and + plates are 40 px; the field can be cleared while typing, and on blur or Enter an empty or invalid value falls back to the minimum and anything above the cap is capped; `SETTING_RANGES` and `clampInput` in `shared/number-input.ts`): work block 5-90, short break 1-30, long break 1-60, blocks before a long break 1-10, focus nudge 5-60. Then the **Start the next block automatically** switch with its helper text ("Plover waits for you after each break." when off; "Plover starts the next block after a short break, unless you haven't checked in." when on).
- **Blocking:** the `BlockList` (§4.6).
- **Where Plover appears:** **Show Plover on all sites** and **Hide the buddy everywhere** switches, **Size on pages** (§4.2), and the **Sites without the buddy** list.
- **Calendar:** connect/disconnect (a `.plover-btn-secondary`), and **Warn me before meetings**, a segmented control 5 min / 10 min / Off stored as `settings.headsUpMinutes` (see §4.8).
- **Appearance:** theme (System, Light, Dark).
- **Keyboard shortcut:** shows the current shortcut from `browser.commands.getAll()` (the `_execute_action` command; "Not set" if empty) and a **Change shortcut** button that opens `chrome://extensions/shortcuts` with `browser.tabs.create`.
- **Account:** **Sign out**, and the **Share usage stats** switch (`settings.shareUsage`, on by default; helper text "Which features you use and when, never your tasks or sites."; §4.15).

Desktop-era rows (Show on desktop, Sounds, 5 more minutes) are not built.

### 4.12 Welcome page

Opens once on install as a three-step walkthrough (`entrypoints/welcome/main.tsx` + `steps.tsx`). Every step sets up something the user needs; explanation-only screens are gone. All copy is in Plover's first-person voice. Plover does not write the user's steps, so no copy says it will.

1. **Account**: the shared sign-in UI (§4.9) in **Create account** mode, with the buddy waving above the card. Advances on its own 600 ms after signing in, but only if the user reached this step signed out; a user who is already signed in sees "You're signed in." and **Continue**.
2. **Block distractions**: "What pulls you off track?" A two-column grid of toggle buttons (`aria-pressed`, selected = compact ink fill) for YouTube, Reddit, X, Instagram, TikTok, Facebook, Netflix and Twitch (`STARTER_SITES` plus Netflix and Twitch), each with its brand logo in a round tile (bundled Simple Icons, CC0; each logo sits on a white tile in its brand colours, with X and TikTok in black, so cut-outs such as the white Facebook "f" and YouTube triangle show as the brand intends; no favicon service, §6; a site with no logo shows its first letter), an **Add another site** input that uses the Blocking view's `siteFromInput`, and a live count ("2 sites added"). Sites already on the blocklist show as pressed, and an added site that is not in the grid joins it as a pressed tile. Choices write `settings.blocklist` straight away, the same way the Blocking view does. The count is not capped here; plan limits belong to the worker (paywall). While sites are picked and `<all_urls>` is not granted, the main button reads **Allow and continue** (it requests the optional all-sites permission from the click, then continues even if Chrome's prompt is declined, and per-site access stays available from the popup) beside **Not now**, with a note that Chrome will ask to let Plover read and change sites. With no sites picked the main button reads **Skip for now**; with sites picked and access granted it reads **Continue**. The buddy celebrates when the first site is added and when access is granted.
3. **Pin me**: a Chrome-style toolbar mock with the real icon. The buddy flies into the puzzle piece, a mock extensions menu opens, a cursor hovers and clicks the pin, and the icon lands in the toolbar slot with a pulsing ring; then the buddy drops back in. **Show me again** replays it. The step reads `action.getUserSettings().isOnToolbar` and listens to `action.onUserSettingsChanged`: when the user really pins Plover, the buddy celebrates and the step says "You pinned me." "Start my first task" calls `action.openPopup()` and keeps the tab open (closing the tab would close the popup); if that throws, it closes the tab. It does not turn Focus mode on. The privacy line sits under the card.

Calendar is not part of onboarding: the popup's "Connect Google Calendar" hint and Settings → Calendar stay (§4.8).

A three-segment progress bar (the newest segment grows from the left in 280 ms) and a Back button; no jumping ahead, and the step isn't remembered across reloads. The buddy above the card stays mounted and does not hop on a step change: it blinks (`working`) between steps and switches to `celebrating` for 1.8 s when the page opens and when sign-in, a first blocked site, all-sites access or pinning succeeds. The card itself doesn't move. A step change is a sliding track: the outgoing step is kept as an inert, `aria-hidden` DOM clone beside the new live step and the pair slides one card width (300 ms, `cubic-bezier(0.23, 1, 0.32, 1)`; Next slides left, Back right) while the card height animates to the new step's height; the clone is removed when the slide ends, and Next/Back clicks during the slide are ignored. Under `prefers-reduced-motion` there is no slide or height animation: the old step fades out in 60 ms and the new one fades in over 120 ms. Focus moves to each step's heading. Only existing tokens are used, so dark mode works. The page is a v8 room (§5.1) on the sand: progress segments above it, the standing buddy on the wall with its feet on the floor edge, the step card on the floor.

### 4.13 History page

Opens in a tab from the **History** link in the popup and panel (`browser.tabs.create` on `task-history.html`; no `tabs` permission needed). The entrypoint is named `task-history` because WXT treats an entrypoint named `history` as a `chrome_url_overrides` page, which would replace the browser's own history page.

A vault of everything done, with **Stats** (default) and **Tasks** tabs (`role="tablist"`; arrow keys, Home and End switch tabs, roving tabindex). The look is the v8 room (§5.1): Stats and Tasks are folder tabs on a room, the eyebrow, title and summary sit on the wall with the floor edge just under them, and every group (stat tiles, chart, cycles, each day of tasks, the clear confirm) is a card on the floor. The header is an all-time summary, `N tasks finished · M focus blocks · X focused`, from `summarize` over all sessions with range from 0 (the same numbers as the Stats tab's All time tiles), so work on unfinished tasks counts.

- **Stats tab** (`features/stats/stats.ts`, pure, from `local.sessions`): a Today / This week (Monday start, the default) / All time switch; tiles for Focus time, Pomodoros, Breaks (short + long) and Cycles, and "N tasks finished"; a daily focus chart within the selected period (Today one day, This week Monday to today, All time seven days at a time with earlier/later week buttons; time above each bar) with a **By task** list for the selected bar (today by default): one row per task with that day's focus time (cut-short blocks included, paused time excluded) and block count (every work block, cut-short ones too, unlike the Tasks tab's completed-block count), sorted by time, using the same calendar-day bounds as the bar (`dailyFocus` gives each day's `dayStart` and `dayEnd`, so DST days line up), sessions without a task grouped as "Untitled task" (`focusByTask`), plus a visually-hidden table; and a newest-first cycles timeline, paginated 10 per page (**Previous** / "Page N of M" / **Next**, `paginate`). Each cycle card shows date and time range (both dates when the cycle spans days), counts, task names, a strip of its blocks (width by duration; skipped or cut-short at 50% opacity) and a **Blocks** disclosure listing each block with times.
- **Tasks tab:** an **In progress** section (`role="region"`, hidden when there are no open tasks) sits above the finished list: open tasks, parked ones included, most recently active first (`lastActiveAt ?? createdAt`, `inProgressTasks`). Each card shows title and `1 of 3 steps · 2 blocks · 1 h 4 m so far · last worked Mon` (same `taskStats` totals over that task's `taskId` sessions; `lastWorkedLabel` of `lastActiveAt ?? createdAt`: today, yesterday, a short weekday within 6 days, else a short date) and the same **Steps** disclosure as finished cards (shared `StepsList` / `StepsToggle`); no other actions. Below it, day groups (Today, Yesterday, then a date), newest first. Each card shows title, `4 of 4 steps · 3 blocks · 1 h 15 m · 3:42 pm` (`features/tasks/history.ts`; focus excludes paused time), a **Steps** disclosure, **Reopen** (`task/reopen`) and **Delete** (`task/delete`, with a 5-second **Undo** via `task/save`). A search field ("Search tasks") filters both In progress and finished tasks by title or step (`inProgressTasks`, `vaultSearch`), showing finished matches as a flat list.
- **Period applies everywhere (2026-12-16):** the Today / This week / All time switch filters the tiles, the daily chart, the **By task** list and the cycles timeline by each session's local start date (changing it returns the cycles to page 1). Today shows one day (no chart arrows); This week shows Monday to today; All time shows seven days at a time with **Earlier week** / **Later week** buttons (`dayOffset` in `features/stats/stats.ts`). A period with no sessions says "No sessions in this period.". The History page still opens when the only data is finished tasks.
- **Export:** **Download CSV** and **Download JSON** build a `Blob` and click a temporary `<a download>`; no `downloads` permission.
- **Clear history** asks inline, with "Also clear focus stats" (off by default). It sends `task/clearDone`, and `stats/clear` (sign-in gated; sets `sessions: []`) when checked. `task/delete` and `task/clearDone` never touch `sessions`.
- A thin trusted view: reads with `useExtensionState()` and writes only through `sendCommand`. Existing tokens only, so dark mode works.

### 4.14 Popup and panel structure

- **Frame and top bar** (`ui/components/Panel.tsx`, `ui/components/NavBar.tsx`). The popup is a fixed 380 × 600 px frame (Chrome caps an action popup at 600 px, and `vh` inside a popup is circular, so the frame has an explicit height) and never scrolls as a page: `html`/`body` are `overflow: hidden`, the tabs and primary controls stay put, and the one list a view can grow (the running step list, the check-in's steps, the saved tasks, the blocked sites) scrolls inside its card with faded edges, except the active steps, which use a thin scrollbar (`.plover-card-fill` card, `.plover-scroll` list, `useScrollEdges`). Fixed content is sized to fit the common states without scrolling (idle buddy 96 px wide, ring 152 px, tighter sheet and card padding in the popup). The in-page panel keeps sizing itself to its content. Both sit in a sand tray (`--color-bg-tray`, 3 px ink border with an inner hairline, both drawn on `::after`/`::before` with the ink-wobble filter) with a cream sheet (`.plover-view`) inside it. The sheet is split into a wall (`--color-bg-page`) and a deeper cream floor (`--color-bg-floor`) separated by a soft wavy SVG edge whose vertical position belongs to the screen (`y ≈ 130` idle in popup / `92` in the panel, `42` (popup) / `44` (panel) during a block, `56` on Tasks and Blocking); cards sit on the floor. In the popup: **Now · Tasks · Blocking** folder tabs sit on top of the sheet (`role="tablist"`/`tab`, arrow keys, Home and End, roving tabindex; the key logic is `ui/tab-keys.ts`, shared with History) — the selected tab uses the wall colour and merges into the sheet, while unselected tabs use wood (`--color-bg-wood`) — and circular outlined **History** and **Settings** icon plates sit on the right. In the in-page panel: no tabs (it shows only **Now**); the eyebrow (the only place the phase label appears outside the timer ring) sits on the left of the same row as the two icons, to save height. **Ink wobble:** `ui/components/InkFilter.tsx` renders one hidden SVG `<filter id="ink8s">` (fractal noise + displacement, scale 1.8) inside the panel root; the frame, sheet and card borders are `::after` pseudo-elements with `filter: url(#ink8s)`, as are the frame hairline, the timer ring outlines and the dashed `.plover-divider`. Buttons, inputs, tabs and text are never filtered. **History** opens `task-history.html` and shows only once there is history; **Settings** calls `openOptionsPage`.
- **View state is local React state in `Panel`**, default **Now** each time the popup opens; it is not stored and not in the worker. The views are one `role="tabpanel"`; unmounted views keep nothing. A control that grabs focus on mount is gated so that returning to **Now** does not steal focus (`arrived` in `Panel`).
- **Now:** site-access banner (popup; there is no eyebrow in the popup, the tabs and the ring label carry the phase), buddy (the locked bird, §5.1; both surfaces, smaller in the panel; standing on the floor edge when idle) with "Ready when you are." under it in the popup while idle (the floor edge falls between the buddy's feet and that line), nudge, sign-in, check-in, calendar card, then the idle "What are you working on?" card (input, **Add steps** and **Start N min** in one row) or the running cards (a 74 px strip of floor edge, with the buddy peeking over the timer card from behind it, then the timer card (ring, Skip / Pause / Stop, and **Mark task done** and **Save for later** stacked under them, the two actions on the current task), then the task card, which holds only the title and the step list; while a check-in is pending the task card with the check-in comes first, above the timer and **Mark task done** is hidden). In the popup the task card takes all the height the timer card leaves, so at least the first three steps of a short list show in full and a longer list scrolls inside the card (thin scrollbar). Because overlay scrollbars hide when idle, a muted caption line at the bottom of the card (`N more steps ↓`, `ActiveSteps.tsx`) counts the steps not fully in view; it is absent when all show, updates on scroll and on ticking, and clicking it scrolls the list to the next hidden step, and the **Focus mode** card (one row: title and help line on the left, switch on the right; only the title and switch during a block). **Tasks:** §4.4. **Blocking:** §4.6.
- **Toast** (`ui/components/Toast.tsx`): a bar pinned to the bottom of the panel content (sticky, inside the frame, never over the page; in the popup it overlays the bottom of the frame so it adds no height) with a message and a compact **Undo**. Its message is announced through the panel's one polite status region (the toast itself has no live role). It takes focus on the action and dismisses itself 5 seconds after it appears; the countdown stops while the pointer is over it or while the user has moved focus into it (the initial focus on **Undo** does not count) and starts again when both leave. If it dismisses while focus is inside it, focus moves to the task box (Now, idle), the timer's **Pause**/**Resume** (Now, running) or the selected tab (Tasks, Blocking).

### 4.15 Usage stats

Product analytics to see when accounts were created, when each user last opened Plover and which features get used. Built on the Supabase project already used for sign-in; no new host or permission.

- **Store:** `public.usage_events` (`docs/analytics/usage_events.sql`): `client_id` (unique), `user_id` (default `auth.uid()`), `event`, `props` (jsonb, under 2 KB), `ext_version`, `occurred_at`, `received_at`. RLS lets an authenticated user insert only their own rows and read none; read it with the service role or the SQL editor. "Account created" is `auth.users.created_at`; "last opened" is the newest `opened` event (`user_last_seen` view). Dashboard queries are in `docs/analytics/queries.sql`.
- **Recording** (`features/usage/`): `eventForCommand` (pure) maps a successful command result to an event; the controller tells `onCommandResult` listeners after each handler returns, and the usage worker records it. `recordUsage` appends to `LocalState.usage.outbox` through the command queue (never await it from inside a queued handler). Pages send `usage/opened` with their surface on load; it is recorded at most once per surface per 30 minutes. `usage/opened` is not a content-script command.
- **Events and props (nothing else is ever sent):** `installed`; `updated` (`from`); `signed_in` (`method`); `signed_up` (`confirmEmail`); `opened` (`surface`: popup, panel, options, history, welcome, blocked); `task_created` (`steps` count); `task_done`; `timer_started` (`via` command type, `justFive`); `pomodoro_completed` (`blocksCompleted`); `checkin_answered` (`picked`); `focus_set` (`on`); `blocking_set` (`on`, `sites` count); `peek_used` (`minutes`); `calendar_connected`; `calendar_disconnected`.
- **Sending:** `flushUsage` upserts up to 100 outbox rows on `client_id` with `ignoreDuplicates` (insert-only, no rows returned), so retries are safe, then removes the sent ids. It skips when signed out or opted out, and failures keep the outbox. It runs after each recorded open, after sign-in and on the `usage-flush` alarm every 30 minutes. Events recorded before sign-in (`installed`) go out after the first sign-in.
- **Opt-out:** `settings.shareUsage` (§4.11). When off, nothing is recorded and a settings change clears the outbox.
- **Owner step:** run `usage_events.sql` in the live Supabase project. Until the table exists, flushes fail quietly and events wait in the outbox.

### 4.16 Plans and limits

Plover is freemium: **Free** and **Plover Pro** (stored as `"paid"`). Pro unlocks blocking more than 3 sites and custom work-block lengths; free users choose a 15 or 25 minute block. Prices are set on the website, not in the extension.

- **Limits live in one place:** `FREE_LIMITS` in `features/plan/limits.ts` (`maxBlockedSites: 3`, `workMinutePresets: [15, 25]`, `defaultWorkMinutes: 25`), next to the pure helpers every caller uses: `canAddBlockedSite`, `enforcedBlocklist` / `lockedSites`, `isFreeWorkMinutes`, `maxWorkMinutes` (25 on free), `clampWorkMinutes` (a free setting that is not a preset counts as 25) / `clampWorkMs` (caps a block at 25 minutes on free), `isOverLimit`. Paid has no limit (`Infinity`). Changing a number there changes the worker and the UI together.
- **Source of truth:** Supabase `public.profiles.plan` (`'free' | 'paid'`), written only by the website's Stripe webhook with the service-role key; RLS lets a signed-in user read (not write) their own row. Upgrading happens on `https://tryplover.com/pricing` (`PRICING_URL` in `shared/links.ts`).
- **Cache:** `local.plan` (`{ plan, checkedAt }`, default free). Only the worker writes it (`features/plan/worker.ts`). It is not a secret, but pages and the content script never write it, and the worker never trusts a page's idea of the plan.
- **Refresh** (`refreshPlan`): on every sign-in path (`auth/google`, `auth/password`, `auth/handoff`), in `reconcile` (install and startup), on the `plan-refresh` alarm every 6 h (`PLAN_REFRESH_MINUTES`), and on the `plan/refresh` command, which any extension page can send (Settings' **Refresh**, or after coming back from the pricing page). It reads `profiles.select("plan").eq("id", <user id>).maybeSingle()` with the extension's own Supabase session (10 s timeout). The read runs outside the command queue, like auth; only the write is queued. `plan/refresh` is not gated and not a content-script command.
- **Rules** (`nextPlanState`, pure): signed out => free at once (sign-out also writes free). A successful read stores its plan and stamps `checkedAt`; a missing row is free. A failed read (offline, Supabase down, timeout, session error) keeps the last known plan for up to 7 days after the last successful read (`PLAN_GRACE_MS`), then falls back to free. So a paying user offline for a day keeps Pro, and nobody keeps Pro forever by blocking Supabase.
- **Dev override:** in dev builds only (`import.meta.env.DEV`), `WXT_DEV_PLAN=paid` or `free` in `extension/.env.local` forces the plan on every refresh, for testing both sides without Stripe. Production builds never read it (`devPlanOverride` returns null when not dev, and the variable is only referenced behind the `DEV` check).
- **Enforcement is in the worker** (the UI only explains it; a page can still write any `blocklist` or `workMinutes` to `storage.sync`):
  - **Blocking:** `features/blocking/worker.ts` builds rules, redirects open tabs and matches peeks from `enforcedBlocklist(plan, settings.blocklist)`. **Downgrade:** the list is kept; on free the first 3 entries (list order) are enforced and the rest are locked (not blocked, not peekable) until the user removes some or upgrades. Upgrading re-enables them with nothing lost. When the stored plan changes while blocking is on, `storePlan` re-applies the rules at once (refresh and sign-out both go through it).
  - **Timer:** every worker path that builds a `TimerConfig` uses `effectiveTimerConfig()` (`clampTimerConfig`: on free, a `workMinutes` that is not 15 or 25 becomes 25; breaks untouched), so a fresh start, a break-to-work tick (running or waiting for **Start**), **Skip** into work and a block parked during a break all get the effective length. `startTimerNow` clamps `endBy` (`clampEndBy`), which covers a meeting-shortened start, focus mode's `endBy` and resuming a parked task whose `remainingMs` is longer than 25 min. Resuming a paused block (`resumeTimerNow`, also **Keep going**) clamps what is left (`clampRunningWork`), so a block paused on Pro and resumed after a downgrade is capped too. A block already counting down when the plan changes is not cut short. **Downgrade:** `settings.workMinutes` is kept (40 stays 40); the effective value is 25 and the UI says so.
- No new host or permission: Supabase is already on the allowlist (§6).

---

## 5. Visual design

### 5.1 Tokens, components, motion

- **Current look: v8 "sand, wall and floor" (shipped 2026-12-08).** Its brand book is the **Plover Design System** artifact (https://claude.ai/artifact/Xmh7dsjqtpGonGDxhCbed6): principles, every token (named as in `ui/tokens.css`), component guidelines with live previews, the locked bird and screenshots of the shipped popup next to the agreed mock-up. It supersedes the earlier directions (v1–v7 boards on the "Cozy UI Audit & Concepts" canvas, the plum-ink Jua/Dongle system, the SVG egg buddy) and the older Figma foundations: where any older doc disagrees, the design system and this section win.
- Sources: the v8 mock-up (`docs/design/v8-sand-wall-floor/`), the locked bird (`docs/design/plover-bird/`) and, for history, the Figma file "Plover — Design Package" (`9ArqIcaIijDNziBxmFBgV9`).
- Buddy art (locked Plover bird, 2026-12-08; source and spec page in `docs/design/plover-bird/`).
  - **Look:** a raymarched 3D bird shaded in flat toon bands with a hand-inked outline (ink `#6b5545`). Cream body `#f4f1ea` with a white belly. Brown-grey cap, cupped wings and back `#dccfbb`. Orange beak `#e8a33d`. Blush cheeks. Tall oval ink eyes. Thin ink legs with three toes, and a soft hatched ground shadow.
  - **Code:** the locked numbers live in `ui/bird/params.ts`, the per-frame motion maths in `ui/bird/motion.ts` (pure, tested) and the shader in `ui/bird/renderer.ts`.
  - **Moods:** `moodFor` maps `BuddyAnimationState` to a mood:
    - `celebrating` → **done**: hop.
    - `focus` → **focus**: calmer breathing, eyes half-close now and then.
    - Every other state → **idle**: breathe, sway, blink.
  - **Placement:** `Buddy`'s `placement` prop is `stand` (whole bird), `peek` (head anchored, glances to the side; used behind the timer card) or `face` (head framed for the mini player).
  - **Tap:** a click squashes the bird.
  - **Rendering:** WebGL at 30 fps under a pixel budget, with 96 march steps (40 for the outline). The context is requested with `failIfMajorPerformanceCaveat`, so a software-only GPU gives no context. With no context, a failed shader compile or a lost context (`webglcontextlost`), the buddy shows a bundled still image instead (`bird-still.png` on extension pages, `bird-face-still.png` in the mini player); the `role="img"` label remains. The mini player on web pages (`face`) draws one still frame and redraws only on a mood change or a click, so no tab runs a 30 fps loop. With `prefers-reduced-motion` the bird draws one still frame. A stopped bird frees its context (`WEBGL_lose_context`). Why: Chrome draws every tab, the popup and its own window in one GPU process, so a slow frame or a slow compile stalls all of Chrome. `bird-face-still.png` is listed in `web_accessible_resources` with `blocked.html` (`<all_urls>`) so the mini player's fallback loads in web pages.
  - **Themes:** the art is the same in both.
- Tokens (`ui/tokens.css`): `--color-bg-tray|page|floor|surface|input|quiet|wood|plank`, `--color-text-primary|secondary|wood|on-brand`, `--color-action-brand-bg|compact-bg|compact-fg`, `--color-progress-fill` (sage that keeps 3:1 on cards and tracks in both themes), `--color-phase-focus`, `--color-border-control` (3 px ink `#6b5545` in light mode), `--color-border-decorative`, `--color-focus`, `--color-status-error`, `--texture-grain` (subtle SVG noise data URI), `--radius-control|card|panel|sheet|pill`, spacing `--space-1…8` (4, 8, 12, 16, 24, 32, 48, 64 px), type sizes `--font-size-caption|label|body|section|heading|display` (12, 14, 16, 20, 28, 44 px), `--size-control` (44 px), `--size-icon` (20 px) and `--size-round-button` (62 px). In light mode: sand tray `#e2d9c7`, wall `#efe9dd`, floor `#e6dbc6`, card `#f6f1e6`, input `#faf6ee`, moss brand `#bccdbf` with `#3f4e44` text, forest pause `#4e5f53` with `#f6f1e6` text. Fonts: **Fredoka** (display: headings, tabs, buttons, timer clock) and **Nunito** (body, inputs, labels), both bundled locally as OFL `.woff2` files.
- Components (`ui/base.css`): pill buttons `.plover-btn-brand`, `.plover-btn-compact` (moss primary), `.plover-btn-secondary` (cream outline), `.plover-btn-danger` (error outline, for destructive actions), `.plover-btn-add` (full-width dashed "add another" row with a plus icon), `.plover-btn-icon` (44 px circular icon-only; `.is-outlined` adds the 3 px ink border and inner ring; must always have an `aria-label`), `.plover-btn-round` (62 px forest play/pause) and `.plover-btn-text` (in-sentence links only); cards `.plover-card`, `.plover-card-header`, `.plover-card-title`, `.plover-card-actions`; `.plover-divider` (dashed separator); `.plover-section-label`; `.plover-empty`; `.plover-progress` (8 px pill track, sage fill; React `ui/components/Progress.tsx` sets `role="progressbar"` with values and a text alternative); `.plover-chip` (plank-style clickable suggestion tag); `.plover-blocklist` (saved domains as plain text beside a Remove button); `.plover-eyebrow`, `.plover-heading`, `.plover-toggle` (62 × 36 px ink-bordered pill switch; `ui/components/ToggleRow.tsx` renders the label, optional description and switch). React: `ui/components/Icon.tsx`, `ui/components/EmptyState.tsx`, `ui/components/NavBar.tsx`, `ui/components/Toast.tsx` and `ui/components/BlockList.tsx`. New UI uses these before inventing new ones.
- **Full pages** (Settings, History, Welcome, blocked page) use the same room as the popup. The body is the sand tray. Content sits in one sheet (`ui/components/Room.tsx`: `<InkFilter />`, optional folder tabs, then `.plover-sheet` with the `floorPath(y)` floor; the sheet, tab and floor rules live in `ui/base.css` and the popup's `.plover-view` uses them too). The page heading (`.plover-page-title`, Fredoka 600 28) and the bird stand on the wall; cards sit on the floor. One main action per screen in moss; everything else cream; forest is only the play/pause plate. No drop shadows. Switches are `.plover-toggle`, dividers inside a card are the dashed `.plover-divider`, and tab switches are the popup's folder tabs.
- Motion respects `prefers-reduced-motion` everywhere (the buddy's animations and tactile button squash/spring transitions all do).

### 5.2 Interaction and clarity principles

The bar every surface (popup, panel, options, blocked page, history) is held to. These come from real UI review of the MVP, and a diff that regresses on one is a bug, not a style nit — review new UI against this list the way you review against §2.3. **This section is where taste/UI feedback lands:** when the user critiques look, feel or intuitiveness, fold the lesson in here as a general principle in the same PR (see CLAUDE.md → Design-doc workflow).

- **Navigation goes somewhere.** A nav entry shows its destination on its own and marks itself current (`aria-current="page"`); it never scrolls a long page to a heading.
- **Flat controls, meaningful tone splits.** A second tone is only for large areas where the boundary means something (wall and floor, sky and ground). Small controls (buttons, tabs, inputs, switches, timer, cards) stay one flat colour. An edge treatment goes on every button or on none.
- **Separate chrome from content.** A user must be able to tell at a glance what is information and what is interactive, and what is _done_ versus what is still text. Put a divider, a surface/background change, or clear spacing (at least 12px) between a task's content and its actions, including when a narrow layout wraps the actions onto their own line under the content (a progress bar must never nearly touch a button) — never let resume / mark-done / delete sit as undifferentiated text beside the task. Completed state reads as completed (strikethrough, muted `--color-text-secondary`, a check), not as more prose.
- **Actions look like actions.** Anything clickable is a real control (`.plover-btn-*`, `.plover-chip`, `.plover-toggle`), not bare text. A control's purpose is obvious from its icon and/or label; don't make the user guess what a button does. A label states the outcome, numbers included: an action that sets a length or amount says it ("Shorten to 17 min", not "Shorten"), so nobody has to click to find out. `.plover-btn-text` renders as underlined text and reads as a link: keep it for inline, in-sentence actions. A standalone action is a button: primary (one per card), secondary (outline), icon (always with an accessible name) or danger. Skip and Stop (or the Mark task done check) on the timer are outlined icon buttons, and each icon says its outcome: a check finishes, a square stops; two controls never do the same thing on one card; a row of actions uses buttons, never underlined text. The reverse holds too: a non-clickable hint or note never borrows a control's shape (pill, border, shadow); it reads as plain text.
- **The agreed mock-up is the reference.** A restyle matches its layout, order, copy, sizes and spacing, not only its tokens; anything that differs is listed in the PR and agreed with the owner.
- **One group, one card.** Things that belong together (the timer, the current task, saved tasks, focus and blocking, calendar) sit on one `.plover-card` that differs from the page colour. A divider alone is not a section. The buddy, nudge and sign-in stay outside cards.
- **Every destination is visible.** A surface with more than one view shows its views in a nav bar. Do not hide a destination at the bottom of a scroll.
- **Empty states teach.** An empty list shows the buddy, one sentence and one primary action (`EmptyState`), not a bare hint line.
- **Color carries meaning.** Destructive actions (delete, clear history) use the error/danger color (`--color-status-error`) so the risk is visible before the click. Reserve the brand color for the primary action on a surface. An action that ends a session or throws work away asks first (an inline confirm that names the consequence, with the safe choice focused), and the primary button on that surface leads back to the work, not to the exit.
- **Motion shows direction once; success alone gets a flourish.** A step or view change shows where the user went with one calm movement (a slide), never a hop or stagger on top; the buddy's hop and celebration are kept for real successes. Reduced motion becomes a short fade.
- **Navigation is visible and multi-modal.** Don't hide movement behind a single input. A view that steps through items or days offers visible, clickable affordances (e.g. ‹ › side arrows on a day/week view), responds to the keyboard (arrow keys move the selection), and supports the gestures people already expect (swipe left/right to change day). If a view can be navigated, it says so on screen.
- **Guide the eye.** Use selection/highlight state and lightweight cues (an arrow, a hint, a focus ring) to point at the next action. The current selection is always visible, in both themes: a selected state never uses the same colour as the card it sits on (fill it with the compact ink, like the nav pill), and a state change such as paused changes shape (dashes, an icon), not only opacity.
- **Every onboarding step earns its place.** A step either sets something up the user needs (account, sites to block, pinning) or removes a blocker. Explanation-only screens ("here's how I'll help", "I'll sit in the corner") and optional integrations the user can find later (Calendar) are not onboarding steps.
- **Different actions look different.** Two forms with different purposes (create account, sign in) differ in heading, copy and main button, not only in one label, and a segmented switch says which one the user is in. Never reuse one form and swap a single word.
- **Consistency and economy.** Controls that belong together share one row and one visual treatment — a control pair (e.g. two timer or day controls) sits on a single line, consistent with the pause control, rather than each inventing its own frame. Prefer one line over a stacked frame; keep layouts tight.
- **The popup never scrolls as a whole.** The tabs and primary controls stay put; when content can grow (a list), that list scrolls inside its card with faded edges.
- **Parts of a shape stay distinct in both themes.** Two areas that touch (a ring's band and its centre, a track and its fill, a well and its card) never share a colour in light or dark. Dark mode is not the light palette inverted: check each shape in both themes, most of all in its emptiest state (paused, waiting, zero progress), where the fill no longer separates the parts.
- **Keep content clear of edges.** Text and controls sit at least the card padding (18 px, the same as the corner radius) inside every card's outer edge, on every surface; the popup has no tighter override. Nothing touches a border or tucks into a rounded corner. When a row does not fit inside the padding, make its parts smaller or wrap the row; never take the space from the padding. `popup-no-scroll.spec.ts` checks this on each popup view.
- **Fit the frame, no scrollbars.** A fixed-width surface (the 320px panel, the popup) lays its content out to fit: action rows wrap onto a second line instead of overflowing, and nothing ever scrolls sideways. Size the frame to its content so the user never has to reach for a scrollbar; if a short window truly can't fit it, wheel/touch scrolling still works but no browser scrollbar chrome is drawn. A clipped scroll region shows a fade at the edge that has more. When content can grow (a task list), put it last: fixed controls and navigation go above it, so growth only pushes more of the list below the fold, never a control.
- **Each line of a stack has one job, and looks it.** Two lines stacked in a card never share a style. Context (which task, which day) is the small muted eyebrow (`.plover-eyebrow`); the question or title the user acts on is the heading. If both read the same size and weight, the eye can't tell which one to answer.
- **Copy earns its place.** Every visible string adds something the control, label or layout does not already say: a number, a consequence, what will happen, a privacy note, or why something is disabled. No text that restates a label ("Press Cancel to cancel"), a heading that echoes its eyebrow or the line above it, a tooltip that repeats visible text (a tooltip that names an image-only state, like the buddy's, stays), a state prefix that repeats a switch ("On:", "Off:"), or an empty state that only says the list is empty (say how it fills instead). Icon-only controls still keep their `aria-label`.
- **Text fits its shape.** Text drawn inside a fixed shape (the timer ring, a chip, a badge) is sized from that shape, not from a global type size, so it never touches or crosses the shape's edge when the shape is resized for a tighter surface. Shrinking a container means checking what is inside it.
- **Accessibility is table stakes.** Every control takes clicks over at least 44 × 44 px, even when it is drawn smaller (pad it or give it a transparent hit area), and hit areas never overlap. Everything reachable by click is reachable by keyboard and announced to screen readers; selection and focus are never conveyed by color alone; motion respects `prefers-reduced-motion`. An action that removes the focused control moves focus to the next sensible control and announces the outcome.
- **Primary content beats secondary actions for space.** What the user is working on (the current step and the ones after it) stays visible while they work: in a fixed frame it is never squeezed to make room for an action. Put actions on the object they act on in the card that already holds the related controls (**Mark task done** sits with **Save for later** in the timer card), and keep a content card to its title and body. A list that cannot fit scrolls inside its card with a visible scrollbar; no row is left half cut at the edge. **Hidden content says it is there:** overlay scrollbars hide when idle, so a list that overflows also shows a visible count of what is out of view (`3 more steps ↓`) that is a real control; never rely on a scrollbar alone.
- **Say what a button does, and keep saved items quiet.** Keep the primary start action short and stable (**Start timer**), keep the secondary action (**Add steps**) visually secondary, and label a saved task's action by what it does (**Resume** for a parked block, **Start** for a fresh one). A saved domain is plain text beside its Remove button (chip styling is for actions such as adding a suggestion); saved tasks are separated by dashed dividers, not boxed, with one above the first task too. Progress says what comes next, not only how much: a saved task shows its next step by name, with the count in a small ring, and the time in its own colour, so lines that mean different things never share one grey. An empty state that leads to an action is that action (the empty block list is a button that focuses the add box). A chip that adds something leads with a plus icon, not a decorative dot. Primary pill buttons stay compact (44 px moss, 46 px brand) so they do not crowd the row they sit in. A scroll region that holds the current item (the active steps) uses a thin visible scrollbar and a bold current row, not an edge fade that hides it.

---

## 6. Permissions, network and privacy

**Permissions (install time):** `storage`, `alarms`, `activeTab`, `declarativeNetRequest`, `identity`, `notifications`, `scripting`. **Optional:** host access `<all_urls>`. **`externally_connectable`:** `https://tryplover.com/*` only (dev builds add `http://localhost:5173/*`); it is a manifest key, not a permission, so there is no new install warning. Adding or widening any permission is a design change: update this section and justify it for store review.

**Outbound hosts (documented allowlist):** the project's `*.supabase.co` (auth, usage events unless opted out under §4.15 and reading the user's own `profiles.plan` under §4.16), `accounts.google.com` (OAuth), `www.googleapis.com` (Calendar). Fonts and assets are bundled. A new host is a design change.

**Uninstall survey:** `syncBuddyScript` (install, startup and every permission change) calls `runtime.setUninstallURL` with `https://tryplover.com/bye?v=<version>&site=all|some|none` (`uninstallUrl`, `features/site-access/origins.ts`), so Chrome opens a one-question "what made you leave?" page on the website after removal. The two coarse flags (version, and whether the buddy had all sites, some or none) are all it carries: no task data, no identity. It's a page Chrome opens, not a request Plover makes, so the allowlist above is unchanged. The website owns the page (#620).

**Privacy rules:** the content script reads nothing from the page and sends only the commands in `CONTENT_SCRIPT_COMMANDS` (`buddy/dragHintSeen`, `task/startRecent`, `timer/pause`, `timer/resume`; §4.1, §2.3 rule 7); no browsing history; no keystroke content (counts only, if ever); no screenshots uploaded anywhere; tasks never leave the device. **Usage stats** (§4.15) send an event name, a few counts/enums/booleans, the extension version and a timestamp to the project's Supabase, tied to the signed-in account; never task titles, step text, domains, URLs or calendar data. Settings → Account → **Share usage stats** turns it off (nothing is recorded, the unsent outbox is cleared). The host is the existing `*.supabase.co`, so the allowlist is unchanged. Privacy policy: https://tryplover.com/privacy (must mention usage stats).

---

## 7. Backend: plover-server (paused)

Paused 2026-12-09: the extension does not call `plover-server` while AI is off, so it is not part of the allowlist or the build (`WXT_PLOVER_BACKEND_URL` is gone). The separate repo (`tryplover/plover-server`, Python/FastAPI on Cloud Run) is untouched; reviving AI means re-adding the host to §6 and a design change here.

---

## 8. Build, CI and release

### 8.1 Tooling

pnpm workspace with one package, `extension/` (WXT + React 19, TypeScript strict with `noUncheckedIndexedAccess`). Vitest with WXT's `fakeBrowser`; no real network in tests. Husky pre-commit runs ESLint and Prettier on staged files. Commands are in `CLAUDE.md`.

### 8.2 CI (`.github/workflows/ci.yml`)

Every PR and push to `main`: install → typecheck → lint → test (coverage on PRs; soft 60% gate on `features`, `shared`, `worker`). Each push to `main` also builds an unversioned test build and attaches it to the run as an artifact (30 days); it is not released or sent to the store.

### 8.3 Design-doc check (`.github/workflows/design-doc.yml`)

On PRs, if the diff touches a load-bearing path and not `docs/DESIGN.md`, the check fails. Load-bearing paths: `extension/manifest.config.ts`, `extension/wxt.config.ts`, `extension/src/worker/**`, `extension/src/entrypoints/background.ts`, `extension/src/entrypoints/content/**`, `extension/src/shared/types.ts`, `extension/src/shared/messages.ts`, `extension/src/shared/storage.ts`, `extension/src/features/*/worker.ts`. A PR that touches them without changing the design (a refactor or bug fix) adds the label **`no-design-change`** to pass, and says why in the description.

### 8.4 Release

- `release.yml`: a `vX.Y.Z` tag (or manual run) runs the checks, builds the store zip with production `WXT_*` values, verifies the manifest (version matches; no `host_permissions`; no static `content_scripts`), attaches the zip to a GitHub release and, once store credentials exist, uploads and submits it.
- Versions are chosen by hand: nothing reaches the store without a tag.
- Details and one-time setup: `docs/RELEASING.md`. Running locally: `docs/RUNNING.md`.

### 8.5 End-to-end tests (`.github/workflows/e2e.yml`)

A Playwright suite in `extension/tests/e2e/` drives the built extension in headless Chromium: popup start → pause → skip → Mark task done → Undo; the Tasks and Blocking views (add by typing and by suggestion, remove, the **Block sites now** switch); the blocked page (**Go back** past a tab redirected while open, **Close tab**, peek); History list, steps and Clear confirm on seeded data; Settings work-block stepper; the buddy drawing on a local page and opening its panel, and at each buddy size in a top and a bottom corner with the panel clear of it. The fixtures copy `.output/chrome-mv3` to a temp dir and set `host_permissions: ["<all_urls>"]` there so the buddy draws headless; the real build is untouched. Sign-in is faked by writing `needsSignIn: false` and a placeholder `sb-*-auth-token`; no real network (a local HTTP server serves the test page). Screenshots go to `extension/tests/e2e/.screens/` (git-ignored). The workflow runs on pull requests and manual dispatch and uploads the screenshots and Playwright report as artifacts. Locally: `pnpm build && pnpm e2e` (set `PW_CHROMIUM_PATH` to use a specific Chromium). Vitest excludes `tests/e2e/**`.

---

## 9. Planned (designed, not built)

Each entry is the agreed design in brief. Before building one, write a plan in `docs/plans/`, and move the entry into §4 when it ships.

### 9.2 End-of-task wrap-up

Ticking the last open step (or **Mark done**, including the running-screen **Mark task done**) stops the timer, turns off focus and blocking, and shows a wrap-up: "Nice work on '…'. How did that session go?" with **Smooth / Okay / Tough**, an optional one-line note, **Done** or **Skip**. The eyebrow shows blocks and minutes for the task (from `sessions`). Stored as `task.reflection { mood, note, at }`, local only. `transient.wrapUpTaskId` drives the screen; commands `wrapup/answer`, `wrapup/skip`. Unticking within 10 s reopens and resumes. If a check-in answer completes the task, the wrap-up replaces the return to the timer. No stats in v1.

### 9.3 Allow access for blocked sites from the popup

The Blocking view (§4.6) is built. What remains: sites added in the popup that would get Chrome's plain error page (no host access) show an **Allow** button that requests access for that domain, so the calm blocked page appears. Needs a decision on how to ask without the popup closing during the permission prompt.

### 9.8 "Just 5 minutes" start

Next to **Start** (new task) and **Resume** (saved task), a text button **Just 5 min** starts a normal full work block (`timer/start` or `task/resume` with `justFive: true`) and sets `local.justFiveUntil = now + 5 min` with a one-shot `just-five` alarm. Pausing disarms the alarm and resuming shifts the deadline by the nonnegative pause duration. When it fires and the timer is still a running work phase, the worker pauses the timer and sets `transient.extendOffer`; the panel and buddy bubble then ask "Keep going?". **Keep going** (`timer/keepGoing`) clears the offer and resumes, so the block can become a full Pomodoro. **Stop here** (`timer/stopHere`) clears the offer and stops and parks the task: the session is recorded as not completed, so it counts as focus time but not as a Pomodoro. Any transition that leaves the work phase (stop, skip, park, mark done, the block ending) clears `justFiveUntil`, the alarm and `extendOffer` in `applyTransition`. `reconcileTimer` re-creates the alarm when `justFiveUntil` is in the future and applies the pause when it has passed. Worker logic is in place; the buttons and bubble are not built yet.

### 9.9 Next step after a break

When the next work block starts (after **Start**, or automatically), the buddy's bubble shows "Next: <first open step>" for 20 s and the running screen scrolls that step into view (it already carries **NOW**). The snapshot gains `nextStep: string | null`; the content script still receives only display text.

### 9.10 Start again from History

Finished tasks in the History Tasks tab get **Start again**: a copy with the same title and steps, all unticked, saved as a new open task (`cloneTask` pure; `task/save`), then "Added to Your tasks." Useful for recurring work.

### 9.11 When you focus best

Stats tab card, shown once there are ≥10 Pomodoros in the last 30 days: a 7 × 24 weekday-by-hour heatmap of focus minutes and one line, "You focus best Tue–Thu, 9–11 am" (the 2-hour window and weekday run with the most focus). Pure `focusHeatmap(sessions, now, days)` and `bestWindow(heatmap)` in `features/stats/`.

### 9.12 Weekly recap

The first time the popup or panel opens in a new week (Monday start) after a week with any sessions, a dismissible card: "Last week: 6 h 10 m focus · 14 Pomodoros · 5 tasks · best day Wed" with **See history**. `local.recapSeenWeek` (week start) stops it repeating. Pure `weeklyRecap(sessions, tasks, weekStart)`.

### 9.13 Plan a focus block from the calendar

With the calendar connected and the timer idle, when the next event is ≥ `workMinutes` away (looking 3 h ahead), the calendar line reads "You're free until 11:00." and **Start** uses that window; when it's shorter, it offers a shortened block that ends 1 min before the event (existing conflict offer, `shortenTarget`). Pure `freeWindow(events, now, horizonMs)` in `features/calendar/`.

### 9.14 Soft weekly goal

Settings: **Weekly goal**, "Focus on N days a week" (default 4, or Off). A day counts with at least one Pomodoro. The idle screen shows "3 of 4 days this week" with seven small dots; it resets Monday and never shows a lost streak. Reaching the goal plays the buddy's celebration once that week (`local.goalCelebratedWeek`). Buddy accessories as rewards wait for real character art.

### 9.15 Optional backup to the user's Google Drive

Settings → **Backup**: "Back up to your Google Drive" stores one `plover-backup.json` (tasks, sessions, settings) in the Drive **app data folder** (hidden, only Plover can read it) using the user's own Google token (`drive.appdata` scope via `launchWebAuthFlow`, like Calendar). Daily alarm plus **Back up now**; **Restore** merges by id. Plover's servers never see it, so "no Plover cloud sync" still holds. Host `www.googleapis.com` is already allowed. **Blocked on the owner:** add the `drive.appdata` scope to the Google OAuth consent screen.

### 9.16 Full-tab focus view (idea, not designed)

From the Otto comparison (`design/otto-comparison/`, section 9): a page in its own tab that shows the running timer large, for people who want the timer on screen while they work. Parked on 2026-12-03 (redesign decision D6: not now). The popup's timer card and the mini player on web pages already show the timer, so before designing it, find out whether users ask for it. Open points: what it shows besides the timer (current step, the buddy), whether it opens from the popup or the mini player, and whether it needs a new entrypoint.

### 9.17 Popup restyle: sand, wall and floor (v8) — follow-ups

The v8 light theme, sand tray, folder tabs, wavy wall-and-floor sheet, flat controls, plain-text blocklist, and bundled Fredoka + Nunito fonts are built (design reference in `docs/design/v8-sand-wall-floor/`). The buddy peeking over the timer card and the ink wobble are built (2026-12-08). Remaining follow-ups to decide later:

- **Dark theme:** design pass for the two-step forest wall/floor palette (currently keeps the existing dark tokens with a subtle floor step).
- **Out of scope:** the shell shelf (gamification, post-launch).

The locked bird renderer and the bird peeking over the timer card shipped on top of this restyle (§5.1, §4.3).

### 9.18 v8 on the full pages

The blocked page is in the room (2026-12-08). The rest, one PR each:

- **Settings:** built (2026-12-08).

- **History:** built (2026-12-08).

- **Welcome:** built (2026-12-08).

### 9.19 Forgot password

The sign-in box (§4.9) has no way to recover a forgotten password; a user who signed up with email and password is locked out. Plan: a **Forgot password?** text button under the password field opens a one-field form (email, prefilled) with **Send reset link**. It sends `auth/resetPassword { email }`; the worker calls Supabase `auth.resetPasswordForEmail(email, { redirectTo: "https://tryplover.com/reset-password" })` and always answers "If an account exists for that email, we sent a reset link" (no account probing). The user sets the new password on the website, then signs in again in the extension. The command is unqueued and ungated, like the other auth commands. No new host: the request goes to the project's Supabase. **Depends on plover-website:** a `/reset-password` page that handles Supabase's recovery link and calls `auth.updateUser({ password })`, and `https://tryplover.com/reset-password` in Supabase → Authentication → URL configuration → Redirect URLs.

---

## 10. Open questions

- **Session expiry mid-focus:** keep running and ask to sign in afterwards (proposed).
- **Timer presets:** add a 50/10 "deep work" preset?
- **Calendar scope:** primary only, or let the user pick calendars?
- **Edge Add-ons listing:** needed, or is the Chrome Web Store enough?
- **Wrap-up (§9.2):** three moods or a 1–5 scale; show past reflections in the Done section; start the next saved task automatically (proposed: no).
- **Saved tasks:** restore focus mode on resume (currently no).
- **Content-script settings writes:** the content script still writes some settings straight to `storage.sync` (corner, hidden sites, hide everywhere). Moving those writes behind commands would let `storage.sync` be locked down as well, the same way commands are now (§2.3 rule 7).

## 11. History

- 2026-05-24: original desktop task-tracker spec (superseded; `docs/archive/`).
- 2026-10-02: pivot to a desktop buddy with five simple features.
- 2026-10-19: Plover becomes a Chromium extension; stall nudge dropped.
- 2026-10-26: Electron app deleted.
- 2026-10-27: site access becomes optional, requested on the welcome page.
- 2026-11-05: waitlist gate dropped; sign-up open.
- 2026-11-07: Figma styling, dark mode, saved tasks, settings in a tab, smarter site input, buddy clock; this doc replaces the pivot spec and per-feature design files; the welcome page becomes a six-step walkthrough.
- 2026-11-08: **Mark task done** on the running screen with Undo (`task/reopen`); History page replaces the popup's Done list.
- 2026-11-10: History page becomes a stats and task vault: every phase is recorded with cycles and pause time; export and `stats/clear`.
- 2026-11-10: end-to-end Playwright suite and `e2e.yml` workflow (§8.5).
- 2026-11-10: focus mode picks up the most recent open task when none is active; the check-in only appears when the block's task has an open step (#529).
- 2026-11-10: the popup banner and a Settings switch grant all-sites access without the welcome page (`siteAccess/dismissBanner`).
- 2026-11-10: keyboard entry in task breakdown: Enter suggests steps, Enter in a step adds the next, Ctrl/Cmd+Enter starts, and the popup focuses the title box (#517).
- 2026-11-10: popup accessibility: labelled task input, headings, per-row control names, status announcements for timer phases and check-in, focus after Write my own / Start / Settings Remove (#534, #535, #536).
- 2026-11-11: the blocked page's heading, countdown and button match the real blocking state: breaks, paused focus and manual blocking no longer claim a focus block is ending (#545).
- 2026-11-11: task titles wrap to two lines (full title in a tooltip) in Your tasks and the Done/Deleted banners instead of truncating to one line; each task is a tinted card and the heading shows the count (#518).
- 2026-11-11: the in-page panel keeps **Suggest steps** and **Write my own** on one line with 12px between them and the task box, and disabled buttons render at 70% opacity instead of 50% so their text stays above 3:1 contrast (#539).
- 2026-11-12: Escape (page or panel) and a click outside close the in-page panel; the content script reads only the key and the event path and checks `event.source` on the panel's close message (#524).
- 2026-11-12: the Focus mode calendar-conflict offer sits right under the toggle, scrolls into view and takes focus, so it is no longer hidden below the fold in the popup (#530).
- 2026-11-12: the blocked page names the blocked site and, after focus ends, offers **Continue to <host>** back to the original URL (#525).
- 2026-11-12: **Add to list** in the steps editor saves a task without starting a block (`task/save` only) (#531).
- 2026-11-12: empty-blocklist hint under the Focus mode and Block sites now toggles, deep-linking to Settings > Blocked sites (#567).
- 2026-11-12: while a check-in is pending it replaces the task's step list in the panel and popup (no duplicate checkboxes, no Mark task done), keeping the timer controls above the fold (#566).
- 2026-11-12: the History Tasks tab lists open and parked tasks under **In progress** with steps, blocks and focus time so far (#532).
- 2026-11-13: the in-page panel grows to fit its content (up to the viewport) so the timer controls aren't hidden below the fold (#571).
- 2026-11-13: the History link shows once any focus time is recorded, and the History header counts all focus blocks, not only finished tasks' (#572).
- 2026-11-13: the on-page buddy is a focusable button: Tab reaches it, Enter/Space opens the panel (#573).
- 2026-11-13: the meeting-conflict offer says how long the shortened block will be, "Shorten to 17 min" (#578).
- 2026-11-13: History's Stats/Tasks tabs switch with the arrow keys and are one Tab stop (#585).
- 2026-11-13: the 5-minute meeting heads-up shows during any work block, not only in focus mode, and a block that ends right before a meeting saves the task instead of starting a break (#577).
- 2026-11-13: the History Stats tab lists focus time by task for the selected day, cut-short blocks included (#579).
- 2026-11-13: answering the check-in and Undo move focus to the next control and announce what happened (#584).
- 2026-11-15: the in-page panel fits its frame with no scrollbars: the timer action row wraps instead of overflowing sideways.
- 2026-11-15: buddy size (Small, Medium, Large) in Settings; the on-page buddy resizes live and the panel follows its height.
- 2026-11-16: the store listing is Public, not Unlisted; the store copy is written for store search.
- 2026-11-18: after a break the timer waits for Start, or starts automatically when the setting is on and the last check-in was answered, so it no longer runs blocks nobody is there for (#546).
- 2026-11-18: History cycle cards show both dates when a cycle spans more than one day.
- 2026-12-03: the popup gets a top bar with **Now · Tasks · Blocking** tabs and History and Settings icons; Your tasks moves to Tasks, a Blocking view lets you add, suggest and remove sites in the popup, and the Done and Deleted undo banners become one toast (UI redesign phase C; §4.14).
- 2026-12-03: the blocked page becomes one card with **Go back** as the primary action, and a timed peek (`blocking/peek`, 1–15 min, no cap) answers the blocking-strictness question (UI redesign phase F; §4.6).
- 2026-12-03: the settings page is rebuilt as sectioned cards with a sticky section list on wide screens; the work block minimum is 5 min and the focus nudge minimum 5 min; **Warn me before meetings** (`headsUpMinutes`) replaces the fixed 5-minute lead (UI redesign phase G; §4.11).
- 2026-12-04: the buddy art is redrawn as the chosen bird (egg body, light belly, round eyes, soft brows); states and behaviour do not change (§1, §5).
- 2026-12-05: unstarted saved tasks read "25 min block" and step counts pluralise (#615); the Focus mode switch gets a muted help line (#610). #608 and #609 are covered by the 2026-12-03 redesign.
- 2026-12-08: v8 sand, wall and floor restyle; the locked Plover bird replaces the SVG buddy (WebGL renderer, moods, peek over the timer card, framed face in the mini player) (§5.1, §9.17).
- 2026-12-08: the popup is brought to the v8 mock-up: no eyebrow, "Ready when you are.", **Break it down** and **Just start** replace **Suggest steps** and **Write my own**, the Focus mode and Block sites now rows share one layout, the buddy peeks over the timer card, and borders get the ink wobble (§4.3, §4.14, §5.2).
- 2026-12-08: new extension icon and store images: the locked bird on a forest tile replaces the old sage icon (toolbar, notifications, welcome "Pin me" step); store screenshots and promo tiles in `docs/launch/store-assets/`.
- 2026-12-08: full pages get the v8 room (`Room`, shared sheet and tab styles); the blocked page moves into it with a moss **Back to work** (§4.6, §5.1, §9.18).
- 2026-12-09: AI step suggestions removed (compute cost); task steps are written by hand.
- 2026-12-09: freemium entitlement model: `local.plan` cached from Supabase `profiles.plan`, refreshed on sign-in, startup, every 6 h and `plan/refresh`, with a 7-day offline grace; limits in `FREE_LIMITS` (§4.16).
- 2026-12-09: the worker enforces the free plan: only the first 3 blocked sites get rules and free work blocks are 15 or 25 minutes on every start, resume and break-to-work path; settings are kept so upgrading restores them (§4.5, §4.6, §4.16).
- 2026-12-09: usage stats: feature events sent to Supabase, with a Settings opt-out (§4.15, §3, §6).
- 2026-12-10: new extension icon: a flat, front-on Plover face filling the tile (hairline traced from the 3D bird, teardrop beak) replaces the bird on a forest tile, in the toolbar, notifications, the welcome "Pin me" step, the store icon and the logo; source in `docs/launch/store-assets/source/face-icon/`.
- 2026-12-16: **Mark task done** moved from the task card to the timer card, next to **Save for later**, so the popup's task card holds only the title and steps and shows at least three steps, with an `N more steps ↓` cue when the list overflows (§4.3, §4.14, §5.2).
- 2026-12-17: the timer row's third icon is **Mark task done** (a check) while a task is active, replacing **Stop**, which only duplicated **Save for later**; Stop stays for a timer with no task (§4.14, §5.2).
- 2026-12-16: onboarding revamp (#646): three welcome steps (Account, Block distractions with the site-access grant, Pin me); Hello, Meet your buddy, How I'll help and Calendar removed; the shared sign-in UI gets distinct Create account and Sign in modes (§4.9, §4.12, §5.2).
- 2026-12-16: bird GPU safety: the bird never stalls Chrome. Software WebGL (no context under `failIfMajorPerformanceCaveat`), a compile failure or a lost context shows a still image; the web-page mini player is one still frame; a stopped bird frees its context; shader march steps lowered to 96/40 (§5.1).
- 2026-12-16: Settings sections become one page each, picked by the URL hash, with the nav always visible and the current section marked (§4.11, §5.2).
- 2026-12-16: popup refinements split out of #746: Start reads Start timer, Add steps is secondary, saved tasks say Resume or Start with dashed dividers, saved domains are plain text, the active step list has a thin scrollbar and no edge fade, and the Stats period applies to the chart, daily tasks and cycles (§4.3, §4.4, §4.13, §4.14, §5.2).
- 2026-12-17: saved tasks show a step ring and the next step instead of the steps/block caption and bar; the empty block list is a bird-face button that focuses the add box (§4.3, §4.4, §5.2).

### Stopwatch preview

Build with `WXT_PRO_PREVIEW=true pnpm build` to enable the timer selector.
The worker accepts one active timer at a time. The stopwatch uses local
timestamps, includes browser downtime and excludes paused time. Focus mode
can block sites until stop. Manual blocking remains independent.
Users can stop a running watch after sign-out or a change of build.

### Stopwatch history

Select an open task or leave the stopwatch unassigned. Stop saves one
local work session with the original task title after at least one second
of active time. Stopwatch time contributes to focus totals and task time.
It does not increase Pomodoro, Pomodoro cycle or "By task" block counts; a task with only stopwatch time shows its time alone. The CSV phase for
these sessions is `stopwatch`.

### Timer presets

In preview builds, use Settings → Focus to save named timer presets locally.
Applying one while the Pomodoro timer is idle changes the four timer settings
in Chrome settings sync. Names remain local. Deleting a preset leaves the
current settings unchanged.

The GitHub test ZIP on main enables the preview. Standard builds and store
releases leave the flag unset. Browser tests check both configurations.

### Phase 1 controls

The popup shares the Settings segmented radio control and the existing
timer typography. Preset names use the standard text field. The task
picker uses the same field and focus styles with a native select. This
keeps keyboard navigation and type-ahead for long lists. Chrome draws the
open menu. The stopwatch has no progress ring because it has no end time.
