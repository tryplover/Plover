# Handoff: Plover 0.4.0 partner thread

Written 2026-12-16 by the session
https://claude.ai/code/session_01FkpELRVu9TkHWwFkhzL6B5 on branch
`claude/intelligent-volta-fgxqcu` (PR #755). A new session reads this file and
continues the work. Delete `docs/handoff/` before #755 merges, or in the first
PR of the next session; `docs/ROADMAP.md` stays the status file.

## How to work with this user

- Write every message to the user in ASD-STE100 Simplified Technical English.
- Show structural issues with diagrams and UI changes with screenshots
  (@2x for screenshots the user sees). The user is on Windows PowerShell
  (`D:\GitHub\Plover`); `pnpm dev` did not run for them, so give zip builds
  (see "Builds for the user").
- Act as a partner. Keep this main thread for design, dispatch and review, and
  send separate pieces of work to subagents (CLAUDE.md: plan in `docs/plans/`,
  then delegate; Haiku by default, Sonnet when tricky).
- The user asked for `/setup-pstack`. It was not available in this
  environment. Run it first if your session has it.
- Git: push only by merge, never rebase or force-push. Stacked PRs.
  Merge commits and other commits end with the session's Co-Authored-By and
  Claude-Session trailers.
- Ask before you merge any PR. Merges are the user's call.

## Keep the user up to date: the artifacts

The user follows the work in three artifact pages. Their HTML sources are in
`docs/handoff/artifacts/`. The old artifacts belong to the old session; if you
cannot republish them, create new ones from these files and give the user the
new links.

| File | Title | Old link | What it is |
| --- | --- | --- | --- |
| `roadmap.html` | Plover road to 0.4.0 | https://claude.ai/artifact/XZ69rrJs7Bhza9qhtZWj7T | Kanban board. **Keep it updated** after every merge, new PR or decision. |
| `motion.html` | Plover onboarding motion | https://claude.ai/artifact/P8Bo7VgMQRcguRwW125FcC | Four step-transition variants with slow-motion and reduced-motion toggles. Decision made: **Sliding track**. |
| `stopwatch.html` | Plover stopwatch options | https://claude.ai/artifact/MoJbEimwfcKAzhNrTtJmsb | Stopwatch comparison. Decision made (#739 + #740, label "Timer"). Reference only. |

To re-create a page:

1. Call the `claude-artifacts` `guide` tool (topic `pages`) once before the
   first publish of the session.
2. Call `publish_files` with no slug, `title` from the table, `icon`
   (`map` for the roadmap, `play` for motion, `timer` for stopwatch), and
   `files: [{as: "index.html", path: "<abs path>/docs/handoff/artifacts/<file>"}]`.
3. To update later: edit the file, then `publish_files` with the slug and the
   `base_version` from the last result. Tell the user you "created" or
   "updated" it, never "published".

Editing the roadmap board: all cards are in the JS array `C` near the end of
`roadmap.html`. Each column is `[cssClass, heading, cards]`; each card is
`[title, description, lane, release]`, where `release` is `'v3'` (0.3.x),
`'v4'` (0.4.0) or `''`. Columns: Waits on you / New issues / To do /
In progress / Ready to merge / Done. Check the render with Playwright
(no page errors, all six columns visible) before you publish.

## State on 2026-12-16

Open PRs (all need the user's go-ahead to merge):

- **#756** (draft) onboarding revamp, branch `claude/onboarding-revamp`,
  Part of #646. Three steps: Account (Create account / Sign in modes that look
  different), Block distractions (site grid, add a site, site-access grant
  folded in, Skip), Pin me. Removed: Hello, Meet your buddy, How I'll help,
  Calendar, AI copy. 639 unit tests, 58/58 e2e. Screenshots are in the PR
  body, hosted on branch `claude/pr-756-screenshots` (image host only, never
  merge; delete it after #756 merges). Not covered by tests: the
  "Allow and continue" state (sites picked, access not granted), because the
  e2e build grants all-sites access. Ask the user to test it by hand.
- **#755** (this branch) Forgot password plan (DESIGN §9.19), sign-up email
  issue in ROADMAP, PowerShell env-var footgun, this handoff.
- **#753 → #754** popup refinements, then running step list with
  "N more steps". Merge in order when CI is green.
- **#743 stack** (#739–#743) stopwatch with Timer label. Green.
- **Paywall stack #726 → #727 → #731 → #751** (trial). Waits for the user's
  Stripe test-price check on 2026-12-17.

Merged today: #749, #752, #750.

## Next work, in order

1. **Onboarding motion PR** stacked on #756: the "Sliding track" variant from
   `motion.html` (steps slide left/right as a carousel; Back slides the other
   way; reduced motion = short fade only). Read
   `docs/handoff/onboarding-animation-research.md` for timings and the
   current motion. Remove today's stacked effects (diagonal enter, child
   stagger, segment pop). Screenshots or a short frame strip in the PR.
2. **Settings: one page per section** instead of a nav that scrolls to
   sections. Plan first, add a §5.2 rule if it generalises.
3. **One preview build with Insights and the stopwatch.** Insights is on #746
   (History → Insights), the stopwatch is on #739–#743; they conflict in
   `options/main.tsx`. Build with `WXT_PRO_PREVIEW=true` and give the user a
   zip.
4. After the Stripe test: merge the paywall stack, plan gate for Insights
   (Free 7 days, Pro all history; drop `WXT_PRO_PREVIEW`), stopwatch Pro
   check (port #737 gate and long-run tests).
5. Forgot password (needs a website `/reset-password` page and a Supabase
   redirect URL), Supabase custom SMTP (sign-up confirmation emails did not
   arrive; built-in SMTP is rate-limited), store screenshot 2 (AI-era caption),
   tag v0.3.2, then the v0.4.0 release gate.

## Builds for the user

The user cannot set env vars the bash way. Build zips here and send them:

```bash
WXT_PRO_PREVIEW=true pnpm --filter ./extension run zip
```

The build needs the Supabase URL, anon key and Google client ID. They are in
the public release zip of v0.3.1 (`gh api` the release asset, read the
values from its built JS). Never print them in chat. Smoke-test the build
with Playwright using the full Chromium (`executablePath`
`/opt/pw-browsers/chromium-*/chrome-linux64/chrome`); the headless shell does
not load extensions.
