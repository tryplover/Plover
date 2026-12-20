# Plan: timer-first Now view, a bigger bird, and task entry moved to Tasks

## Context (owner feedback, 2026-12-20, testing the v0.4.0 build)

Built on `claude/pro-unlock` (PR #808, not merged yet), so the Pro gating is in
place. The owner's words, condensed:

- "Instead of asking what you are working on, it should start with the timer.
  Like most Pomodoro timers, they clearly have a 25-minute display, and then
  underneath it says Start timer."
- "Remove Just 5 min on the first version. It's not needed."
- "Show different options: 15 and 25 minutes for beginners (Free), and with Pro
  they can change the time however they like."
- "Move the task stuff into Tasks. Add a task opens 'What are you working on?'
  with the previous tasks and anything new."
- "Make the bird bigger. We discussed this before." Issue #799 asks for the
  88 px Sandy artwork in the toolbar popup, the floor aligned with her feet, no
  tagline, and the Focus hint "Block your sites and focus." The in-page panel
  already has this (§4.14). The popup still shows a 52–60 px WebGL buddy.
- "The corners are still not fixed." #791 fixed the in-page panel's corner ring.
  In the popup, the card borders still show small gaps and nicks (the ink-filter
  edge nick in the `plover-ui-styling` skill). Look at the popup at 1x and fix
  what looks broken at the corners and edges.
- "Blocking looks good, I'm happy with that." Don't change Blocking.

Read first: `CLAUDE.md`, `docs/code-style.md`, `docs/engineering-principles.md`,
and `docs/DESIGN.md` §4.3, §4.4, §4.5, §4.14, §4.16, §4.17, §5.1, §5.2. Also
read the `plover-ui-styling` and `plover-testing` skills.

## Target design

### Now, idle, signed in (popup and in-page panel)
1. **Bird:** Sandy at 88 px on the wall, feet on the floor edge, playing a
   random reaction when the view appears, as in the panel today. Use
   `PanelBird` / the Sandy WebPs in both surfaces.
2. The **Timer / Stopwatch** switch.
3. **Timer card**, mirroring the stopwatch card's look:
   - A large time display (e.g. `25:00`) showing the effective work length.
   - Under it, the length options. On Free: a two-option segmented control,
     **15** / **25** min. On Pro: the same presets plus a way to set any length
     5–90. Reuse Settings' existing number control or stepper; don't invent a
     new one. Pro timer presets, if any are saved, may show here as chips.
   - Changing the length writes `settings.workMinutes` the way Settings does.
     The worker already clamps on Free (`clampTimerConfig`). On Free, the custom
     control is replaced by the `UpgradeNote` pattern, quiet, only where
     restricted.
   - Then **Start timer** (primary button). It starts a block with the current
     task if one is active, otherwise with no task, using the existing
     `timer/start`.
4. **Focus mode** card and the one quiet line under it (trial line, trial-ended
   notice or calendar hint), as now.
5. **Removed from Now:** the "What are you working on?" card, **Add steps**, and
   **Just 5 min**. Keep the `justFive` command and the worker path if other
   surfaces use them (check `SavedTasks.tsx` and `TaskBreakdown.tsx`). Delete
   them only if nothing else uses them, and update DESIGN to match.
6. If a task is active (e.g. picked in Tasks), show its title as a small line
   above **Start timer** ("Working on: …") with a way to clear it.

### Tasks tab
7. At the top: an **Add a task** button (prominent; see issue #802 for the empty
   state).
   - Clicking it opens the task-entry UI moved from Now: "What are you working
     on?", the input, **Add steps**, and starting the task (which starts the
     timer and switches to Now's running view, as starting from Now did).
   - It also shows the recent and saved tasks to pick from, which is the
     existing saved-task list.
   - Reuse the existing components (`TaskBreakdown`, `SavedTasks`, the
     task-entry form). Move them; don't duplicate them.
8. **In-page panel (no Tasks tab):** it shows Now only. Give it a small
   **Add a task** text button under the timer card that opens the same
   task-entry form inline in the panel. The panel's room for this is limited, so
   check it against the panel-height e2e.

### Running, check-in, stopwatch and signed-out states
9. Unchanged, except that the bird is Sandy where the idle view shows a bird.
   The buddy peeking over the running timer card stays as it is.

## Rules
- The popup is a fixed 380 × 600 frame and must not scroll (popup-no-scroll
  e2e). The in-page panel scales to fit (panel-height e2e).
- Plan limits are enforced by the worker. The UI only explains them.
- Keyboard: every control is reachable and labelled; tabs keep their roving
  tabindex.
- Update DESIGN §4.3, §4.4, §4.5 and §4.14 to the new structure, add a §11
  history line, and fold the general principles behind the owner's feedback into
  §5.2: the primary action of a screen leads (a timer app opens on the timer);
  secondary flows move to their own tab; one-off shortcuts don't crowd the first
  screen.
- Close the gap for issue #799 and say so in the PR (it can be closed with
  "Closes #799"). If #802's empty Tasks state is solved, add "Closes #802" too.

## Verification
- From the repo root: `pnpm typecheck && pnpm lint && pnpm test`,
  `node scripts/check-code-rules.mjs`, then `pnpm build && pnpm e2e`, all green.
  Update the e2e specs that assumed task entry on Now (`popup-flow`,
  `just-five`, `checkin`, `focus-conflict`, ...) to the new flow. Don't weaken
  what they test.
- Screenshots at deviceScaleFactor 1 in
  `/tmp/claude-0/s/105085388879/scratchpad/popup-timer-first/`:
  - popup Now idle, Free and Pro, light and dark;
  - popup Now running;
  - Tasks with **Add a task** open, empty and with saved tasks;
  - in-page panel idle and with the task form open.

  Look at every screenshot, especially the corners.
- Delete this plan file in the last commit.
