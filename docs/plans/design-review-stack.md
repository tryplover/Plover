# Design-review stack (#605–#616)

This plan fixes the 2026-11-30 design-review issues as a stack, one PR per issue. Each branch is cut from the one before it, and each PR targets that parent branch. Every level must pass `pnpm typecheck && pnpm lint && pnpm test`. Read the issue (`gh issue view <n>`) for the full problem, quotes and screenshots. DESIGN §5.2 is the bar.

**Out of scope:** #617 and #618 (`needs-decision`), the welcome-flow reorder in #611, path-level blocking (#607), and the §9.3 inline blocklist editor (#610's suggested sites).

**Rules for every PR:**
- Use the existing tokens and `.plover-btn-*` / `.plover-chip` classes; don't add a new component unless the PR says to.
- When behaviour a user would notice changes, update the matching DESIGN §4 section.
- Add a short §5.2 bullet only if the PR adds a new general principle.
- Update any existing unit or e2e test the change breaks. Pure logic gets a unit test.
- Don't touch unrelated code.

| # | Branch | Issue | Change |
|---|---|---|---|
| 1 | `design/615-card-copy` | #615 | Unstarted saved tasks show `25 min block`, not `25:00`; parked tasks keep `12:30 left`. Pluralise the step count (`0 of 1 step`) in `savedTaskCaption` and in History `tasks-tab.tsx`, using the existing `plural()`. |
| 2 | `design/608-buttons` | #608 | Standalone actions use `.plover-btn-compact` instead of `.plover-btn-text`: Skip, Save for later and Stop in `TimerControls.tsx`; Mark task done and the check-in's None yet; Resume and ⋯ in `SavedTasks.tsx`; History's Steps, Reopen and Delete. History Delete uses the danger style already on Clear history. Labels: "Skip to break" on a work phase, "End block" for Stop. Inline in-sentence actions stay text links. Rows wrap. Update e2e selectors that use the old names. |
| 3 | `design/609-popup-height` | #609 | Popup idle: put Settings · History on one footer row, and shrink the idle buddy once Your tasks is non-empty. Add an e2e check that the idle popup with 3 seeded tasks is ≤ 600px tall. Don't build the today tally. |
| 4 | `design/610-blocking-clarity` | #610 | Under the Focus mode toggle, when off: a muted line "Runs the timer, blocks your sites and keeps me quiet." When focus or blocking is on and the blocklist is non-empty: `Blocking youtube.com, reddit.com`, or `Blocking N sites` past 2, linking to `options.html#blocked-sites`. Keep the empty-list hint. |
| 5 | `design/605-blocked-page` | #605 | Blocked page: a `You were on: <task> · <NOW step>` line when there's an active task; a primary `.plover-btn-brand` **Back to work** button (`history.back()` if `history.length > 1`, else `window.close()`); **End focus early** / **Turn blocking off** becomes a secondary button that opens an inline confirm ("This stops your block and unblocks all sites." with End focus / Keep going) before it sends the command. Update §4.6. No 5-minute unblock. |
| 6 | `design/606-panel-controls` | #606 | Running view: the timer and controls stay visible on a long task. Make the step list its own scroll region (max about 40% of the viewport, NOW step scrolled into view) so the timer and controls never leave the frame. Extend `tests/e2e/panel-height.spec.ts` with a 7-step, long-title case at 800px. |
| 7 | `design/607-blocklist-feedback` | #607 | Blocked sites: when input had a path or query that was dropped, the status reads `Added github.com: the whole site (Plover blocks by domain, not by page)`. Add helper text under the field: "Blocks the site and its subdomains." Pure helper `droppedPath(input)` (or similar) in `features/blocking/domains.ts`, with a unit test. |
| 8 | `design/611-signed-out` | #611 (copy part) | Signed-out `SignIn.tsx` in the popup and panel: heading "Hi, I'm Plover.", then "Sign in and I'll help you break down tasks, time your focus and block distractions." Show the buddy awake (`working`). Hide the Settings link while signed out. Update §4.9. |
| 9 | `design/612-calendar-hint` | #612 | Idle home, calendar not connected: one dismissible line "See meetings next to your blocks · Connect Google Calendar", using the existing connect path. Persist the dismissal the way `siteBannerDismissedUntil` does: a new local field with a command, `bannerState`-style pure logic and a test. Update §3 and §4.8. |
| 10 | `design/613-history-in-progress` | #613 | History In progress cards get the same Steps disclosure as finished cards, plus `last worked <weekday or date>` from `lastActiveAt ?? createdAt`. The saved-task card in the popup shows `parked yesterday` / `parked Mon` when parked. Pure date-label helper with a test. Update §4.4 and §4.13. |
| 11 | `design/614-buddy-expression` | #614 | `Buddy.css`: `focus` gets open, steady eyes (no closed arcs); idle and break keep arcs. The blocked page renders the buddy as `nudging`. The on-page clock badge gets an accessible label and tooltip ("Break · 5 min left" / "Focus · 12 min left"). Update §4.1 and §4.6. |
| 12 | `design/616-buddy-menu` | #616 | Buddy menu: **Hide on this site** is the primary chip and Hide everywhere the secondary one. On the first panel open, a one-time hint "Drag me if I'm in the way" (persist a seen flag). Don't auto-avoid page elements. Update §4.1. Delete this plan file in this PR. |
