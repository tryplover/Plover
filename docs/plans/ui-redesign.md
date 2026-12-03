# UI redesign: buttons, sections and a visible structure

Roadmap for the redesign that `design/otto-comparison/index.html` points to. It is a
stack of small PRs. Each PR is green on its own, ships before/after screenshots, and
updates `docs/DESIGN.md` (§4 for behaviour, §5 for the system) in the same PR.
Before a phase is dispatched to subagents, expand it into its own detailed plan
file. Phase 1 is detailed below; later phases are outlines.

## Problem (from the comparison)

The issues are structural. Restyling single screens will not fix them.

1. **No surface contrast.** `--color-bg-page` and `--color-bg-surface` are both
   `#f3eee1` in light mode, so a card cannot look like a card.
2. **Too few components.** `ui/base.css` has brand, compact and text buttons, chip,
   toggle, eyebrow and heading. It has no secondary (outline), icon or danger button,
   card, tabs/nav, progress bar, empty state, toast or dialog.
3. **Actions are links.** 36 uses of `.plover-btn-text` in 14 files. In the popup,
   12 standalone actions are underlined text (Write my own, Add step, Skip, Stop,
   Save for later, Mark task done, Undo, Add sites, Settings, History, ...). §5.2
   already says this is wrong.
4. **No information architecture.** The popup is one scroll that changes with timer
   state (`Panel.tsx`). Settings and History are links at the bottom. Blocking has no
   place of its own.

## Base to build on

`design/system/SPEC.proposed.md` already has founder-selected foundations (16 px
body, 24 px card padding, 8/14/20 radii, clay errors, balanced primary actions) and
proposes secondary outline buttons, navigation, cards, dialogs and feedback. **Use
it as the base; do not replace it.** The Otto comparison adds the IA (nav bar), the
card-per-group rule and the button sweep. Where SPEC and this plan disagree, this
plan wins and SPEC gets a note.

## Decisions (founder, 2026-12-03)

| #   | Decision | Answer | Affects |
| --- | -------- | ------ | ------- |
| D1 | Light-mode card colour (no pure white) | **Cream page, light cards:** page stays `#f3eee1`, cards become `#faf6ec`, with a 1 px sand border. Dark mode is unchanged (`#243329` page / `#2f4236` cards). | Phase 1 |
| D2 | Popup destinations | **Now · Tasks · Blocking** at the top, a gear for Settings and a History icon that opens the History tab. | Phase 5 |
| D3 | In-page buddy panel (320 px) | **Now view only**, same cards, no nav bar. Icon buttons open the Settings and History tabs. | Phase 5 |
| D4 | Timed peek on the blocked page (DESIGN §10 "Blocking strictness") | **Yes, later, own PR:** new command `blocking/peek`, one alarm, §4.6 entry. **Go back** stays the primary button. | Phase 7b |
| D5 | In-page presence: buddy or mini player | **Mini player first.** On web pages the default is a mini player (time, pause/resume, expand). Expanding it shows the buddy and the **Now** panel. The buddy moves from "always on the page" to "inside the expanded player". | PR 6c; DESIGN §1.3, §4.1 |
| D6 | Full-tab focus view | **Not now.** Park in §9 as an idea. | — |

## The stack

Each line is one PR, in order. Phases 1–4 change no behaviour and need no
decisions except D1 (now answered).

| PR  | Title | Scope | DESIGN.md |
| --- | ----- | ----- | --------- |
| 1 | Tokens: surface contrast, spacing, type scale | `tokens.css` only + visual check of every surface | §5.1 tokens list |
| 2 | Components: secondary, icon, danger buttons | `base.css`; no call sites yet, except one proof use | §5.1 components |
| 3 | Components: card, section header, empty state | `base.css` | §5.1 |
| 4a | Button sweep: popup and panel | Replace standalone `.plover-btn-text` in `ui/components/*` with the control from the comparison table | §5.2 sharpen "Actions look like actions" |
| 4b | Button sweep: options, history, welcome | Same, in entrypoints | — |
| 4c | Cards in the popup | Wrap timer, current task, saved tasks, focus/blocking and calendar each in `.plover-card`; no IA change | §5.2 new rule "One group, one card" |
| 5a | Components: nav bar, toast | `base.css` + `ui/components/NavBar.tsx`, `Toast.tsx` | §5.1 |
| 5b | Popup IA: Now · Tasks · Blocking | Split `Panel.tsx` body into three views; nav state is view-local (not worker state); gear and History icons | §4 popup, §2.1 surfaces |
| 6a | Timer card | Large time, round play/pause, skip/stop as icon buttons, progress ring or bar, buddy beside it carries state | §4.5 |
| 6c | In-page mini player | Replace the floating buddy with a mini player; expand shows the buddy and the Now panel. Reuse drag/corner, size, hide per site, hide everywhere and fullscreen hiding from §4.1. Needs its own plan first (see "Mini player: open points") | §1.3, §4.1 rewrite |
| 6b | Tasks view and empty states | Empty state with buddy + one primary action; saved-task rows with progress bar | §4.4 |
| 7a | Blocked page card | Card, larger buddy, **Go back** as primary, short copy | §4.6 |
| 7b | Timed peek (if D4 = yes) | `blocking/peek` command, alarm, confirm dialog with stepper | §4.6, §6 if anything new |
| 8 | Settings per §9.4 | Uses phases 2–5 components; moves §9.4 to §4.11 | §4.11, §9.4 |

Memory rule: one PR at a time. Do not start the next PR until the current one is
merged or the owner says to stack it.

## More founder answers (2026-12-03)

- **Mini player idle:** a small pill (about 90 × 30 px) with the buddy's face and
  **Start**. **Start** begins a block; clicking the face expands to the Now panel.
- **Nudges and check-ins:** the player expands by itself to show the buddy and the
  question; it collapses again after the answer.
- **Mini player controls:** collapsed player shows time and pause/resume and an expand
  control. Skip and stop live only in the expanded view.
- **Timed peek:** confirm dialog with a stepper, 1–15 min, default 5, no daily cap.
  An alarm re-blocks the site when the time ends.
- **Timer card:** a ring around a large time that fills during the block.
- **Delivery:** the whole stack lands on PR #640 (one PR, one commit per phase), not
  a stack of PRs. Each phase passes an independent skeptic review before commit.

## Build process (all phases)

1. Orchestrator adds a "Phase X detail" section below.
2. One implementer subagent builds it. It must not run `git stash`, `checkout`,
   `reset`, `commit` or `push`; only the orchestrator commits.
3. A skeptic subagent reviews the uncommitted diff against this plan, DESIGN §2.3,
   §5.2 and §6, runs `pnpm typecheck && pnpm lint && pnpm test`, `pnpm build &&
   pnpm e2e`, and looks at the e2e screenshots (light, plus dark where colour
   changed). It returns PASS or a numbered list of defects.
4. Fix and re-review until PASS (at most three rounds; then the orchestrator decides).
5. Orchestrator commits the phase.

## Rules to add to DESIGN §5.2 (with the first UI PR, 4a)

- **One group, one card.** Things that belong together (the timer, the current
  task, blocking) sit on one card surface that differs from the page. A divider
  alone is not a section.
- **Standalone action = button.** Underlined text is only for a link inside a
  sentence. A row of actions uses buttons: primary (one per card), secondary
  (outline), icon (with an accessible name), danger.
- **Every destination is visible.** A surface with more than one view shows its
  views in a nav bar. Do not hide a destination at the bottom of a scroll.
- **Empty states teach.** An empty list shows the buddy, one sentence and one
  primary action, not a bare hint line.

## What not to copy from Otto

Upgrade prompts, the "Peek" as the brightest button, social and footer links, a
ticking full-tab timer, any brand, art or copy. Site icons in onboarding must be
bundled (outbound allowlist, DESIGN §6).

---

## Phase 1 detail: tokens (PR 1)

Needs D1. No component or layout change.

**Files**

- `extension/src/ui/tokens.css`
  - Keep `--color-bg-page: light-dark(#f3eee1, #243329)`.
  - `--color-bg-surface: light-dark(#faf6ec, #2f4236)` (D1 value).
  - Add spacing: `--space-1: 4px` … `--space-8: 64px` (4, 8, 12, 16, 24, 32, 48, 64).
  - Add type scale: `--font-size-caption: 12px`, `--font-size-label: 14px`,
    `--font-size-body: 16px`, `--font-size-section: 20px`,
    `--font-size-heading: 28px`, `--font-size-display: 40px`.
  - Add `--size-control: 44px`, `--size-icon: 20px`.
- The whole panel is painted `--color-bg-surface` today (`ui/components/Panel.css:7`,
  `entrypoints/panel/panel.css:4`), so cards inside it could not stand out. Switch the
  panel container to `--color-bg-page`; cards (phase 3) use `--color-bg-surface`.
  Existing card-like blocks that already use `--color-bg-surface` (history cards,
  welcome card, the options list rows) become `#faf6ec` and now stand out on their own.
- The light card on the cream page is only 1.07:1, by design (Otto's white-on-grey is
  about the same). Cards therefore always keep the 1 px `--color-border-decorative`
  border; the colour change alone is not the section boundary.
- `docs/DESIGN.md` §5.1: list the new tokens.

**Do not** replace existing hard-coded sizes with the new tokens in this PR. New
code uses them; old code moves over in the PR that touches it.

**Verification**

1. `pnpm typecheck && pnpm lint && pnpm test`.
2. `pnpm build && pnpm e2e`; compare `.screens/` before and after for the popup,
   buddy panel, blocked page, options, history and welcome, in light and dark.
3. Check contrast on the new card colour: ink `#2f4236` on `#faf6ec` is 9.96:1 and
   clay `#9a453c` is 5.91:1 (pass). Sage `#5e7f6b` on it is 4.12:1, so sage stays for
   large text and fills only, as SPEC already says.
4. PR body: before/after screenshots (light and dark) for each surface.

---

## Phase A detail: components (PRs 2 and 3)

No layout change to any screen except the proof uses listed. All new CSS goes in
`extension/src/ui/base.css`, uses the tokens from Phase 1, and works in light and dark.

**Buttons** (`button` base rule already gives 44 px height, 8 px radius, 1.5 px
control border, 14 px/500 label):

- `.plover-btn-secondary`: the outline button (transparent fill, control border, ink
  text). Hover: fill `color-mix(in srgb, var(--color-border-control) 10%, transparent)`.
- `.plover-btn-danger`: outline in `--color-status-error` (border and text). Hover:
  fill error at 8%.
- `.plover-btn-icon`: 44 × 44, no padding, centred icon, transparent fill, no border
  by default; hover fill as secondary; `.plover-btn-icon.is-outlined` adds the
  control border. Must always have an `aria-label` (document it in DESIGN §5.1).
- `.plover-btn-round`: a 56 px circle for the main play/pause (compact colours:
  `--color-action-compact-bg/fg`).
- Shared states for all buttons: `:active:not(:disabled)` moves down 1 px;
  disabled has no hover or press effect; respect `prefers-reduced-motion` for any
  transition. `.plover-btn-text` stays as is (in-sentence links only).

**Icons**: `extension/src/ui/components/Icon.tsx`, one component
`<Icon name="..." />` rendering an inline SVG, 20 px, `stroke="currentColor"`,
stroke-width 2, round caps and joins, `aria-hidden="true"`, no fill. Names: play,
pause, skip, stop, check, plus, close, settings, history, chevron-up, chevron-down,
arrow-up, arrow-down, trash, more, expand, collapse, undo. Hand-drawn simple paths;
no icon library (SPEC).

**Card and sections**:

- `.plover-card`: `--color-bg-surface` fill, 1 px `--color-border-decorative`
  border, `--radius-card`, padding `--space-4`, flex column, gap `--space-3`.
- `.plover-card-header`: flex row, title left (`.plover-card-title`: 16 px/500),
  actions right, gap `--space-2`, wraps on narrow width.
- `.plover-card-actions`: flex row of buttons, wraps, gap `--space-2`.
- `.plover-section-label`: 14 px/500 sentence case (replaces new uses of the
  uppercase eyebrow for section titles; do not change existing eyebrows yet).

**Empty state**: `ui/components/EmptyState.tsx` with props `buddy?: ReactNode`,
`message: string`, `action?: ReactNode`; centred column, message 16 px, max one
primary action. CSS `.plover-empty` in base.css.

**Proof uses (only these)**:

- In the History Tasks card (`entrypoints/task-history/tasks-tab.tsx`), the
  **Reopen** button becomes `.plover-btn-secondary` and **Delete** becomes
  `.plover-btn-danger`, in one `.plover-card-actions` row; **Steps** disclosure stays.

**Tests**: the repo has no React render-test setup and CLAUDE.md skips TDD for UI
scaffolding, so add no unit tests and no new dependencies. The e2e history spec must
still pass (update selectors only if a role or name changed).

**DESIGN**: §5.1 components list gains the new classes, `Icon` and `EmptyState`,
with the rule that `.plover-btn-icon` needs an accessible name.

## Phase B detail: button sweep and popup cards (PRs 4a–4c)

Use the Phase A components. Keep every accessible name the same unless the plan
says so (e2e and screen-reader users depend on them). No behaviour change.

**Rule:** after this phase, `.plover-btn-text` is used only for a link inside a
sentence. Every other use becomes a real button. Mapping:

| Where | Today | Becomes |
| ----- | ----- | ------- |
| TaskBreakdown: Write my own | text | `.plover-btn-secondary` beside **Suggest steps** |
| TaskBreakdown: Add step | text | full-width `.plover-btn-add` (new class: dashed control border, plus icon, left-aligned label) at the end of the step list |
| TaskBreakdown: Add to list | text | `.plover-btn-secondary` beside **Start** |
| TaskBreakdown: ↑ ↓ × per step (`plover-icon-btn`) | glyph text | `.plover-btn-icon` with `arrow-up`, `arrow-down`, `close` icons; keep the aria-labels |
| TimerControls: Skip, Save for later, Stop | text | Skip and Stop: `.plover-btn-icon.is-outlined` with icons and their current names as aria-label (and `title`); Save for later: `.plover-btn-secondary`. Layout redesign waits for Phase D. |
| Panel: Mark task done | text | `.plover-btn-secondary` with `check` icon |
| CheckIn: None yet | text | `.plover-btn-secondary` in the same row as the step choices |
| SavedTasks: Resume, ⋯ menu, Undo/Restore | text | Resume: `.plover-btn-compact`; ⋯: `.plover-btn-icon` with `more` icon (aria-label as today); Undo/Restore: `.plover-btn-secondary` |
| Panel: Sign in again; SignIn toggles | text | `.plover-btn-secondary` |
| Panel: Add sites (empty blocklist hint) | text in a hint | keep as an in-sentence link (it is one); Phase C replaces it with an empty state |
| Panel: Settings, History (bottom) | text links | a footer row of two `.plover-btn-icon` (`settings`, `history` icons, aria-label "Settings" / "History"); Phase C moves them to the top bar |
| CalendarNext: Start anyway | text | `.plover-btn-secondary` |
| SiteAccess, AllSitesBanner | text | action → `.plover-btn-secondary`; banner close → `.plover-btn-icon` with `close` icon, aria-label as today |
| Options: Remove (site rows) | text | `.plover-btn-secondary` (small risk, easy to re-add) |
| History stats: Previous / Next | text | `.plover-btn-secondary` with chevron icons |
| History tasks: remaining text buttons (Undo, Steps disclosure) | text | Undo: `.plover-btn-secondary`; Steps disclosure: `.plover-btn-secondary` with chevron-down/up icon showing state |
| Welcome: Back, Skip, Not now, Or sign in here, Show me again | text | `.plover-btn-secondary` |

Destructive actions (Delete, Clear history) use `.plover-btn-danger`. Inside the round play/pause button, use `<Icon filled>`; also make `pause` support `filled` (two filled rounded bars) so play/pause/stop match, and redraw `settings` as one toothed gear outline path with a small hub (it now reads like a sun). Note: `button:active:not(:disabled)` applies `transform`; any button that needs its own transform must account for it.

**Cards in the popup and in-page panel (4c).** In `Panel.tsx` and its children, wrap
each group in `.plover-card` on the page-coloured panel:

- Idle: (1) "What are you working on?" + TaskBreakdown; (2) Your tasks (SavedTasks)
  with its label as `.plover-card-title`; (3) Focus mode + Block sites toggles + the
  empty-blocklist hint; (4) CalendarNext when it renders something.
- Running: (1) task title + steps (ActiveSteps/CheckIn) + Mark task done;
  (2) TimerControls (with the small buddy); (3) the focus toggles card.
- The eyebrow, buddy, nudge and SignIn stay outside cards. The card gap is
  `--space-3`. The popup must still fit 360 px wide with no sideways scroll, and the
  in-page panel 320 px (§5.2 "Fit the frame").

**DESIGN §5.2:** add the four rules from "Rules to add to DESIGN §5.2" above
(sharpen existing bullets where they overlap; do not duplicate).

## Phase C detail: popup structure (PRs 5a–5b, with DESIGN §9.3 inside it)

**Components.**

- `ui/components/NavBar.tsx`: a top bar. Left: view tabs using the tabs pattern
  already used on the History page (`role="tablist"`/`tab`/`tabpanel`, arrow keys,
  Home/End, roving tabindex; reuse its logic, do not copy-paste a second version if a
  small shared helper is cleaner). Selected tab: compact fill (`--color-action-compact-bg/fg`)
  pill; others plain text buttons with hover fill. Right: `.plover-btn-icon` **History**
  (opens `task-history.html` as today; shown only when today's condition holds) and
  **Settings** (`openOptionsPage`). Fits 312 px of content width.
- `ui/components/Toast.tsx`: a `role="status"` bar pinned to the bottom of the
  popup/panel content (not `position: fixed` over the page in the content script; it is
  inside the panel), message + optional `.plover-btn-compact` action (e.g. **Undo**),
  dismisses after the same time the current undo banners use. Replace the
  Done/Deleted undo banners in `SavedTasks` with it, keeping timings and the focus
  moves they do today.

**Popup views** (`surface === "popup"`), view state is local React state, default
**Now** every time the popup opens; not stored, not in the worker:

- **Now**: eyebrow, site-access banner, buddy (idle), nudge, sign-in, check-in,
  calendar card, and either the idle "What are you working on?" card (TaskBreakdown)
  or the running cards (task + steps + Mark task done; timer). The **Focus mode**
  toggle stays here (it starts a timer), with its conflict offer.
- **Tasks**: the Your tasks card (SavedTasks), with an `EmptyState` when there are
  none: buddy, "No saved tasks yet." and a secondary **Add a task** button that
  switches to Now and focuses the task input.
- **Blocking**: this is DESIGN §9.3 "Block sites from the popup", built now:
  **Block sites now** toggle; the blocklist as rows (domain + `.plover-btn-secondary`
  **Remove**); an add field + **Add** button; a "Block this site" row for the current
  tab's domain (popup only, via `browser.tabs.query({active:true,currentWindow:true})`
  under `activeTab`; hide the row when the tab is not http(s) or is already listed);
  suggestion chips (youtube.com, reddit.com, x.com, instagram.com, tiktok.com,
  facebook.com) not yet in the list. With an empty list: `EmptyState` "No sites
  blocked yet." above the add controls. Adding the first site while **Block sites now**
  is off does not turn it on silently; it shows a secondary **Turn on blocking** button
  in the card. (This replaces §9.3's "blocking turns on at the first add": an
  automatic switch is surprising; record the change in DESIGN.)
  Writes go through the same settings save path the options page uses for
  `blocklist` (find it; do not add a new worker command unless that path is not
  available to the popup). Pure helpers with TDD in `features/blocking/domains.ts`:
  `suggestedSites(blocklist)` and `currentTabDomain(url)` (uses `normalizeDomain`).
  Make the list UI a shared `ui/components/BlockList.tsx` and use it on the options
  page too, replacing its blocklist editor (same behaviour there).
  Leave out §9.3's "Allow" access request for now; note it in DESIGN §9 as remaining.
- Footer Settings/History icon row from Phase B is removed (now in the top bar).

**In-page panel** (`surface === "buddy"`): no tabs (D3); the top bar shows only the
History and Settings icons; content is the **Now** view. A small text in the Now view
when idle is not needed.

**e2e:** update specs that toggle **Block sites now**, read the blocklist hint, or use
Settings/History links, to click the **Blocking** tab or the icons first. Add one e2e
for the Blocking view: add a site by typing, add a suggestion, remove one; take shots
`popup-5-blocking-empty`, `popup-6-blocking-list` and `popup-7-tasks-empty`.

**DESIGN:** move §9.3 into §4.6 (as built, with the "Turn on blocking" change and
the Allow part left in §9); describe the popup views and top bar in §4 (popup /
panel text) and §2.1 if it lists what the popup shows; §5.1 lists NavBar, Toast,
BlockList.

## Phase D detail: timer card and task rows (PRs 6a–6b)

**Timer card (Now view, running and waiting-for-Start states).** Rebuild the
TimerControls card:

- A progress ring (inline SVG, about 184 px in the popup, 148 px in the 320 px panel)
  with the remaining time large in the middle (`--font-size-display`, 300–400 weight,
  `font-variant-numeric: tabular-nums`) and the phase under it ("Focus", "Short
  break", "Long break") in 14 px. Ring track `--color-border-decorative`; fill sage
  (`--color-action-brand-bg`) for work and ink (`--color-text-primary`) for breaks;
  never amber (SPEC: amber is only the beak). Paused: fill at 50% opacity and the phase
  label reads "Paused". Waiting for Start: empty ring, the full block length shown.
- Progress comes from a pure, TDD-tested helper `phaseProgress(timer, now)` in
  `features/timer/` returning 0–1 from the stored end timestamp, phase length and
  pause state (read the timer state shape; do not add state). The ring re-renders on
  the existing tick; no CSS transition on the ring under `prefers-reduced-motion`.
  The ring has `role="progressbar"` with `aria-valuemin/max/now` and an
  `aria-valuetext` like "12 minutes left of focus"; the time text stays the timer's
  existing accessible text.
- Controls under the ring, one row, centred: **Skip** (`.plover-btn-icon.is-outlined`,
  skip icon) · round play/pause (`.plover-btn-round`, filled icons; "Start" when
  waiting) · **Stop** (`.plover-btn-icon.is-outlined`, stop icon). **Save for later**
  is a full-width `.plover-btn-secondary` under the row. Keep all accessible names.
- The small buddy moves into the card's top-right corner (it carries state). In the
  320 px panel the card must still pass `panel-height.spec`; shrink the ring before
  shrinking text.

**Task rows (Tasks view and SavedTasks).** Each saved task is a card row: title
(16 px/500), "2 of 5 steps" in 14 px secondary, and a thin progress bar under it
(new `.plover-progress`: 6 px track `--color-border-decorative`, fill sage, radius pill,
`role="progressbar"` with values and a text alternative). Actions on the right:
**Resume** (`.plover-btn-compact`) and the ⋯ menu. The bar uses the real done/total
step count (this is the stashed "per-row progress bar" idea; make it accurate: 0 steps
→ no bar). Reuse `.plover-progress` on the History "In progress" cards.

**e2e:** keep names; update shots; add `popup-8-timer-paused` (pause, shoot, resume).

**DESIGN:** §4.5 (timer card, ring, paused look), §4.4 (task rows with progress),
§5.1 (`.plover-progress`).

## Phase E detail: in-page mini player (PR 6c)

Replaces the always-visible floating buddy (DESIGN §4.1) with a mini player drawn by
the content script. The content script still reads nothing from the page and holds
no state; it renders the `BuddySnapshot` and relays clicks as commands.

**States** (collapsed, in the saved corner, Shadow DOM as today):

- **Idle** (no timer): a pill about 90 × 30 px: the buddy's face (small, 24 px) and
  **Start**. **Start** sends the same command path the popup uses to start a block
  on the most recently active open task, or an anonymous block when there is none
  (reuse the worker path focus mode uses, `resumeTaskNow`, through an existing command
  if one exposes it; otherwise add the smallest command and document it). Clicking the
  face opens the in-page panel (Now view) and the hide menu, as clicking the buddy does
  today.
- **Running**: a player about 200 × 44 px: face (click = expand), remaining time
  (tabular, whole minutes; seconds in the last minute, like the clock today), a
  pause/resume `.plover-btn-icon` (filled icons), and an expand `.plover-btn-icon`
  (`expand` icon, aria-label "Open Plover"). Work: sage accent; break: ink accent;
  paused: time at 60% opacity and the pause button shows resume. Skip and stop are not
  on the collapsed player.
- **Waiting for Start** (after a break): the time is replaced by **Start next block**.
- **Nudge, check-in**: the panel expands by itself (Now view shows the check-in or the
  nudge with the buddy). When the panel was opened automatically and the check-in is
  answered (or the nudge times out), it collapses again. A panel the user opened stays
  open.

**Keep from §4.1:** drag to a corner (`nearestCorner`, `settings.buddyCorner`), size
(Small/Medium/Large scales the player; rename the Settings label to "Size on pages"),
hide on this site / hide everywhere menu, hidden in fullscreen, panel open/close rules
(Escape, outside click, `plover/panel-close`, `plover/panel-height`), keyboard (every
control is a real button with a visible focus ring; drag still suppresses the click).
The face is the drag handle and the panel toggle; the pause and expand buttons do not
start a drag.

**Commands from the content script:** if the worker restricts which commands a
content script may send, add exactly the ones the player needs (pause, resume, start)
and document the list in DESIGN §2.1/§6. No new snapshot fields unless needed for
display; if one is needed, it is display-only and documented.

**Tests:** TDD any new pure logic (e.g. `playerMode(snapshot)` → idle | running |
paused | waiting | break, and the auto-collapse rule) under `extension/tests/features/buddy/`.
Update `buddy*.spec.ts` and `panel-height.spec.ts`; shots `mini-1-idle`,
`mini-2-running`, `mini-3-paused`, `mini-4-break`, `mini-5-expanded`.

**DESIGN:** rewrite §4.1 (mini player), §1.3 (Plover is a work buddy; on pages it is a
mini player with the buddy inside), §2.1 content-script row, §4.10/§4.11 label change.

## Phase F detail: blocked page card and timed peek (PRs 7a–7b)

**Blocked page card (7a).** `entrypoints/blocked`: the buddy (large) above one
centred `.plover-card` (max 440 px): the site host, the heading from `blockedCopy`,
the information line ("Next break in mm:ss"), then actions: primary
**Go back** (`.plover-btn-compact`, full width; `history.back()` when there is history,
else close this tab with `browser.tabs.getCurrent()` + `tabs.remove`, label
"Close tab"), then the existing end-focus / turn-off action as `.plover-btn-secondary`,
then the peek button (7b). Keep `blockedCopy` wording rules (§4.6). Light and dark.

**Timed peek (7b).** Only when the page has a destination host.

- A `.plover-btn-secondary` **Open for a few minutes…** opens a confirm dialog (native
  `<dialog>` with `showModal`, labelled title "Open <host> for a few minutes?", one line
  "Plover blocks it again when the time is up.", a stepper − value + (1–15, default 5,
  `clampInput` style, 44 px square buttons), primary **Open for N min** whose label
  follows the value, and **Cancel**. Escape closes; focus returns to the trigger.
- Command `blocking/peek { domain, minutes }`. The worker validates: integer 1–15, the
  domain is in the blocklist and blocking is on; else it ignores the command. It stores
  `local.peeks: Record<domain, untilMs>` (new state, `storage.local`), rebuilds the DNR
  rules without peeked domains, and arms one alarm `peek-end` at the earliest `until`.
  When it fires (and in reconcile on startup), expired peeks are removed, rules are
  rebuilt, and open tabs on that domain are redirected to the blocked page the same way
  as when blocking turns on. Turning blocking off clears `peeks` and the alarm. Pure,
  TDD-tested helpers in `features/blocking/`: `activePeeks(peeks, now)`,
  `nextPeekEnd(peeks)`, and the rule builder taking the peeked domains.
- After the command succeeds, the page navigates to the destination URL.
- e2e: open the dialog, change the value, shoot `blocked-3-peek-dialog`; confirm and
  check the site loads (use whatever local test site the blocked spec already uses).

**DESIGN:** §4.6 (card, Go back, peek), §3 (`local.peeks`), §2.1/§2.2 if they list
alarms, §10 "Blocking strictness" answered (timed peek, no cap), §9.16 progress.

## Phase G detail: Settings page per §9.4 (PR 8)

Build DESIGN §9.4 with the redesign components, then move it to §4.11.

- Layout: page heading, then one `.plover-card` per section with a
  `.plover-section-label`; rows are label left, control right, min-height 52 px, a
  `--color-border-decorative` divider between rows. On screens ≥ 900 px a sticky list
  of section links on the left ("every destination is visible"); below that, a single
  column.
- Sections in order: **Focus** (steppers: work 5–90, short break 1–30, long break
  1–60, blocks per long break as today, nudge 5–60, and the existing
  **Start the next block automatically** switch with its helper text), **Blocking**
  (`BlockList` from Phase C), **Where Plover appears** (§4.2 controls and "Size on
  pages"), **Calendar** (connect/disconnect, plus **Warn me before meetings**: a
  segmented control 5 min / 10 min / Off stored as `settings.headsUpMinutes`
  (`storage.sync`, default 5), replacing the fixed 5-minute heads-up lead in the
  calendar worker), **Appearance**, **Keyboard shortcut** (shows the current shortcut
  from `browser.commands.getAll()` and a `.plover-btn-secondary` **Change shortcut**
  that opens `chrome://extensions/shortcuts` with `browser.tabs.create`), **Account**.
- Steppers keep `clampInput` behaviour; update its caps/minimums to the §9.4 ranges
  with TDD.
- Keep the `#blocked-sites` hash behaviour (focus and scroll to Blocking).
- e2e: settings specs updated; shots `settings-1..n` refreshed, plus one dark shot.
- DESIGN: move §9.4 into §4.11 as built; §3 types (`headsUpMinutes`); §4.8 heads-up
  lead.
