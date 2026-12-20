# Plan: unlock Stopwatch, Insights and presets by plan

## Context

Stopwatch, presets and the History Insights tab are switched on by a build
flag, `WXT_PRO_PREVIEW` (`extension/src/shared/preview.ts`, plus direct reads
in `worker/state-port.ts` and `entrypoints/task-history/history-tabs.tsx`).
Store builds leave it unset, so these features are missing for everyone,
including paying users. The website sells Pro as "unlimited blocked sites,
custom work-block lengths, stopwatch, full insights history", and Free as
including "last 7 days of insights". Payments are live as of 2026-12-20.

Goal: delete the flag. Every build has the three features, and the **plan**
decides access, the same way it already does for blocked sites and work-block
lengths (DESIGN §4.16):

| Feature | Free | Pro (`paid`, including the 7-day trial) |
| --- | --- | --- |
| Insights tab in History | yes, last 7 days (already enforced by `insightsSince`) | full history |
| Stopwatch | no: the switch shows, Stopwatch mode explains it is Pro | yes |
| Timer presets (Settings → Focus) | no: the section explains it is Pro | yes |

Read first: `CLAUDE.md`, `docs/code-style.md`, `docs/engineering-principles.md`,
`docs/DESIGN.md` §2.3, §4.13, §4.14, §4.16, §5.2 and the "Stopwatch preview",
"Stopwatch history", "Timer presets" and "Phase 1 controls" notes at the end of
DESIGN.md.

## Rules

- **The worker enforces, the UI explains** (§4.16). Never trust a page's idea of
  the plan. The plan is `(await getLocal("plan")).plan`. It is already the
  effective plan: `paid` during a trial.
- Use `isPaid` from `features/plan/limits.ts`. Add a named helper there only if
  it reads better at call sites, e.g. `canUseStopwatch(plan)` and
  `canUsePresets(plan)`. Keep all plan rules in that file.
- **Downgrade keeps data**, like the blocklist. Saved presets stay in
  `local.presets` and come back on upgrade. A stopwatch already running when the
  plan drops to Free keeps running, and pause, resume and stop always work,
  because a running block is never cut short either.
- Tone: one quiet `UpgradeNote` where a control is restricted. No nags.

## Changes

### Worker
1. `features/stopwatch/worker.ts`: replace `if (!proPreview) return { error: "Preview disabled." }`
   with a plan check. Free gets `"The stopwatch is part of Plover Pro."`. Only
   *starting* is gated.
2. `features/preset/worker.ts`: always register the handlers. `preset/save` and
   `preset/apply` refuse on Free with `"Timer presets are part of Plover Pro."`.
   `preset/delete`, if it exists, stays allowed so a Free user can tidy up.
3. `worker/state-port.ts`: `isHistoryPage` checks only the sender URL. Keep the
   sender check, which stops content scripts from reading history. Insights
   already clamps to 7 days on Free.
4. Check `GATED_COMMANDS`, `CONTENT_SCRIPT_COMMANDS` and `UNQUEUED_COMMANDS` in
   `shared/messages.ts` / `worker/sender.ts`. Stopwatch and preset commands must
   not become content-script commands. Don't change those lists unless a test
   shows a need.

### UI
5. `ui/components/PanelNowView.tsx`: the Timer / Stopwatch switch
   (`TimerModeSwitch`) shows whenever it shows in preview today, without the
   flag (signed in, idle, no running stopwatch). In Stopwatch mode on Free, show
   an `UpgradeNote` ("The stopwatch is part of Plover Pro.") in place of the task
   picker and **Start stopwatch**.
6. In-page panel (buddy surface): Sandy stays. Today `showsSandyBird` returns
   false in preview builds, which hides Sandy so the switch has room. Show Sandy
   *and* the switch: the switch sits under the bird, in place of where it sits
   on the popup. Update `floorYFor` / `NOW_FLOOR_Y` and `panel-layout.ts` so the
   floor and the scaling (§4.2, "scales as one block") stay right. In Stopwatch
   mode, decide by looking at screenshots whether Sandy stays or gives way to
   the watch, and write the decision in DESIGN §4.14.
7. `ui/components/Panel.tsx`: remove the `preview` / `plover-preview` class.
   If `.plover-panel .plover-preview { overflow-y: auto }` is still needed for
   the stopwatch view to fit, give it a name that says what it is for.
   Otherwise delete it. The panel must not scroll (popup-no-scroll and
   panel-height e2e).
8. `entrypoints/options/FocusSection.tsx`: the Presets block shows for every
   signed-in user. On Free, an `UpgradeNote` ("Timer presets are part of Plover
   Pro.") replaces the save form and list.
9. `entrypoints/task-history/history-tabs.tsx`: `TABS` always includes
   `insights`.
10. Delete `shared/preview.ts` and every `WXT_PRO_PREVIEW` reference in
    `extension/` (src, tests, env typings, `.env.example`).

### CI
11. `.github/workflows/ci.yml`: drop `WXT_PRO_PREVIEW` from the test-build step.
12. `.github/workflows/e2e.yml`: drop the "Check the Insights preview" step and
    the preview-only job. `pnpm e2e` on a normal build must cover everything.

### Tests
13. Unit (worker): stopwatch start refused on Free and allowed on paid and on
    trial. A running stopwatch can pause, resume and stop after a downgrade.
    Preset save and apply refused on Free and allowed on paid. The Insights
    port serves `task-history.html` and disconnects other senders, with no flag.
    Remove flag stubbing from `tests/worker/state-port.test.ts`.
14. Unit (UI): Free Stopwatch mode shows the UpgradeNote. Free Settings presets
    show the UpgradeNote.
15. E2E: `phase1.spec.ts` drops the `preview` skips. Seed a paid plan (or a
    trial) for the stopwatch and preset flows, and add one Free test that sees
    the upgrade notes. `insights.spec.ts`, `history.spec.ts` and
    `popup-no-scroll.spec.ts` lose their flag handling. `sandy-autoplay.spec.ts`
    and `panel-height.spec.ts` stay green. Add a check that Sandy and the switch
    both show in the idle in-page panel.

### Docs
16. `docs/DESIGN.md`: §4.13 (Insights is in every build; Free sees 7 days),
    §4.14 (panel layout with Sandy and the switch), §4.16 (Pro unlocks
    Stopwatch and presets; the worker refuses them on Free; downgrade
    behaviour), §8 (no preview build). Fold the "Stopwatch preview" / "Timer
    presets" notes at the end into the feature sections, dropping every
    "preview builds" phrase. Add a §11 history line. The Design doc check
    requires DESIGN.md in this PR.
17. `docs/ROADMAP.md`: remove the "replace the `WXT_PRO_PREVIEW` flag" leftover
    and note the unlock under "Merged".
18. Delete this plan file in the last commit.

## Verification

From the repo root: `pnpm typecheck && pnpm lint && pnpm test`,
`node scripts/check-code-rules.mjs`, then `pnpm build && pnpm e2e` on a build
**without** `WXT_PRO_PREVIEW`, all green. Take screenshots (deviceScaleFactor 1)
of the popup and the in-page panel, idle, in Timer mode and in Stopwatch mode,
Free and paid, light and dark, and look at them. Put them in the scratchpad.
They are not committed.
