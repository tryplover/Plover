# Plan: make the Pro features easy to find

## Context (owner feedback, 2026-12-20, testing the v0.4.0 build on a trial account)

"I'm curious about the Insights and the other Pro features. I can't really see
any of them. I'm not sure where I can access them. Make them somewhat more
intuitive to find."

Built on `claude/pro-unlock` (PR #808), which puts Stopwatch, timer presets and
History → Insights in every build, gated by plan. Today:
- **Insights** lives on the History page (`task-history.html`), which opens from
  a small round History icon in the popup's top bar. `NavBar.tsx` shows that icon
  **only once there is history** (`showHistory`), so a new user has no way in.
- **Stopwatch** is the Timer / Stopwatch switch on Now.
- **Timer presets** are in Settings → Focus.
- Settings → **Plan** says "Plover Pro trial · ends …" with **Upgrade** /
  **Manage plan**, but doesn't say what Pro includes or where each feature is.

A parallel PR (`claude/popup-timer-first`) is rebuilding the popup's **Now**
view (`PanelNowView.tsx`, `Panel.tsx`, the Tasks view). **Do not edit those
files.** Stay in `NavBar.tsx`, the options page (`entrypoints/options/*`), the
History page (`entrypoints/task-history/*`) and `features/plan/limits.ts`, so
the two PRs don't conflict.

Read first: `CLAUDE.md`, `docs/code-style.md`, `docs/engineering-principles.md`,
and `docs/DESIGN.md` §4.11, §4.13, §4.14 (top bar), §4.16, §5.2.

## Changes

1. **History is always reachable.** The popup's History icon shows for every
   signed-in user, not only once there is history. Give it a clear accessible
   name and a tooltip ("History and Insights").
   - Its empty state must say what will appear: "Finish your first focus block
     to see it here." This overlaps issue #805 (hide the CSV and JSON exports
     until a session exists). Do #805 too, and put "Closes #805" in the PR.
2. **Insights is easy to spot on the History page.** Check its tab label, its
   order (consider making Insights the default tab for Pro and trial users) and
   its empty state, for a new user with no sessions. On Free, the existing
   7-day limit and upgrade note stay.
3. **Settings → Plan lists what Pro includes, and where.** Under the plan row,
   add one compact list:
   - Unlimited blocked sites → Blocking
   - Any work-block length → Settings · Focus
   - Stopwatch → the Now tab's Timer / Stopwatch switch
   - Timer presets → Settings · Focus
   - Full Insights history → History · Insights

   Each item is a link where one exists: the History page; Settings anchors via
   the existing fragment navigation; for Stopwatch, plain text naming where it
   is. On a trial, title the list "Included in your trial". On Pro, "Included in
   Plover Pro". On Free, "Plover Pro adds", next to **Upgrade**. Take the
   feature names from one constant next to `FREE_LIMITS` / `PRO_FEATURE_NOTE` in
   `features/plan/limits.ts`, so the list, the notes and the website stay in
   step.
4. **Trial line:** the popup's "Plover Pro trial · ends … · See plans" link
   goes to the pricing page. Leave it. That line lives in `TrialNotices.tsx`,
   which belongs to the parallel PR's area, so don't touch it.
5. **Docs:** update DESIGN §4.11, §4.13, §4.14 (History icon always shown) and
   §4.16, and add a §11 history line. Fold the owner's feedback into §5.2 as a
   general rule: a paid feature must be findable from where a user would look
   for it, and the plan screen says what each feature is and where it lives.

## Verification
- From the repo root: `pnpm typecheck && pnpm lint && pnpm test`,
  `node scripts/check-code-rules.mjs`, then `pnpm build && pnpm e2e`, all green.
  Add e2e coverage: a new signed-in user sees the History icon and the History
  empty state; Settings → Plan lists the features on Free and on trial.
- Screenshots at deviceScaleFactor 1 in
  `/tmp/claude-0/s/105085388879/scratchpad/pro-discoverable/`: the popup top
  bar for a new user; History empty and with data, Free and Pro; Settings → Plan
  on Free, trial and Pro; light and dark. Look at each one.
- Delete this plan file in the last commit.
