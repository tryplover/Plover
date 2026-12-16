# Plover UI and Productivity Insights

**Status at review** · [Main at 8fd567d](https://github.com/tryplover/Plover/commit/8fd567d) · [Draft PR #746](https://github.com/tryplover/Plover/pull/746) · [Reviewed changes](https://github.com/tryplover/Plover/pull/746/files)

Plover now keeps manual blocking on across focus sessions and lets users write their own task steps. The next change makes the timer duration visible before a session starts and adds Productivity Insights to History. The UI and Insights changes are on `chatgpt-threads` at `d8b1c7a`. **Insights is available in test builds only.** This document records the work and proposed next steps. It does not enable any features.

## Already merged into main

| Area | What changed | PRs |
| --- | --- | --- |
| Timer and tasks | Preserve the five-minute offer after a pause or early alarm. Clear a pending check-in when its task is removed. | [#688](https://github.com/tryplover/Plover/pull/688), [#685](https://github.com/tryplover/Plover/pull/685) |
| Blocking | Keep manual blocking on until the user turns it off. Handle closed tabs, unusual site names and trailing dots. | [#677](https://github.com/tryplover/Plover/pull/677), [#679](https://github.com/tryplover/Plover/pull/679), [#733](https://github.com/tryplover/Plover/pull/733), [#734](https://github.com/tryplover/Plover/pull/734), [#738](https://github.com/tryplover/Plover/pull/738) |
| Calendar and sign-in | Ignore stale calendar results, skip late reminders and queue updates to the sign-in flag. | [#696](https://github.com/tryplover/Plover/pull/696), [#680](https://github.com/tryplover/Plover/pull/680), [#705](https://github.com/tryplover/Plover/pull/705) |
| Task steps and privacy | Remove AI step suggestions from the extension. Add usage reporting with a Settings opt-out. Server shutdown and live website privacy text need separate verification. | [#728](https://github.com/tryplover/Plover/pull/728), [#730](https://github.com/tryplover/Plover/pull/730) |
| Usability and testing | Improve History keyboard focus, popup scrolling, check-in layout and dark-mode timer contrast. Report browser failures and collect screenshots in GitHub Actions. | [#722](https://github.com/tryplover/Plover/pull/722), [#724](https://github.com/tryplover/Plover/pull/724), [#725](https://github.com/tryplover/Plover/pull/725), [#729](https://github.com/tryplover/Plover/pull/729), [#748](https://github.com/tryplover/Plover/pull/748), [#736](https://github.com/tryplover/Plover/pull/736) |

Merge status alone does not confirm a Chrome Web Store rollout.

## What PR #746 changes

- **Now and the step editor.** Show the configured duration on the main button, such as **Start 25 min**. Make **Add steps** the secondary action.
- **Saved tasks.** Separate rows with dashed lines. Show **Resume** when a saved timer has time left. Show **Start** for a fresh session.
- **Active steps.** Emphasize the current step. Remove the edge fade and use a thin scrollbar so the text stays readable.
- **Blocking.** Show saved domains as plain text. Keep the lock icon beside a locked domain. The upgrade control comes from [#731](https://github.com/tryplover/Plover/pull/731).
- **Stats.** Apply Today, This week and All time to the chart, daily task list and cycle history. Allow week navigation in All time. Keep empty states usable.
- **History → Insights.** Select a day by mouse or keyboard. Show focus time, active days, daily average, streak, best day, busiest start hour and the five tasks with the most focus time.

The interface uses the [Plover design system](../DESIGN.md), including Fredoka, Nunito, hand-drawn borders, existing cards, buttons and UpgradeNote. The activity calendar and weekly bars are new because the existing components had no equivalent views. Both use existing colour and spacing tokens.

## Access and calculations

| Insights feature | Free | Pro and active seven-day trial |
| --- | --- | --- |
| Calendar | Today and the previous six local dates | All saved history in 28-day periods |
| Totals, daily average and task ranking | Last seven dates | Selected period |
| Streak | Up to seven days | Can extend across earlier periods |
| Weekly comparison | Hidden | Four complete Monday–Sunday weeks, with a comparison of the latest two |

The worker reads the effective plan. The trial code supplies `paid` during a trial. The worker applies the date limit before it calculates results. Only the History page can request an Insights snapshot. Insights uses local data and adds no permissions or telemetry. Stats, Tasks and exports keep their existing access.

A session counts on its local start date. Partial work counts. Pauses and breaks do not count. The average includes days with zero focus. Show a busiest hour only when it has at least three starts and a unique lead.

Show one muted upgrade note when a Free user has older records. Hide it during work and check-ins. A downgrade hides older Insights and preserves the saved history.

## Checks completed

At `d8b1c7a`, 701 local tests passed. A separate temporary combination with the trial branch passed 39 targeted tests. These runs overlap. Both preview and standard builds passed. GitHub passed type checking, lint, tests, the design document check and [Playwright](https://github.com/tryplover/Plover/actions/runs/49704928270).

The tests cover local midnight and daylight saving changes, restricted worker access, keyboard navigation, older periods, plan changes, upgrade visibility and clearing history. The visual review used nine Chromium screenshots with sample data, including dark mode.

To repeat the review, check out `chatgpt-threads` and run `WXT_PRO_PREVIEW=true pnpm build`. Load `extension/.output/chrome-mv3` as an unpacked extension. Open **History → Insights**. Use more than 28 days of sample history to check both plans. Run `pnpm build` and reload the extension to confirm that the standard build shows only Stats and Tasks.

## Proposed roadmap

### 1. Resolve the visual review findings

- [ ] Fix the step editor first. At 380 × 600 px, the bottom of the Focus mode card is cut off. Keep its toggle and text visible and add a popup layout test.
- [ ] Make day and week navigation distinct in Stats. Check mouse, keyboard and screen reader labels.
- [ ] Give total focus time more emphasis than the two supporting figures. Check light and dark themes, empty history and long durations.

### 2. Integrate the plan and trial

- [ ] Follow the plan dependencies in order. Review [plan state #726](https://github.com/tryplover/Plover/pull/726), [worker limits #727](https://github.com/tryplover/Plover/pull/727), [upgrade UI #731](https://github.com/tryplover/Plover/pull/731) and [trial #751](https://github.com/tryplover/Plover/pull/751). PR #746 currently targets the upgrade UI branch.
- [ ] After the dependencies land, update #746 against main. Recheck the dark-mode timer and browser workflow against the latest changes.
- [ ] Test trial start, expiry, upgrade and downgrade while an older period is open. Confirm the correct dates appear immediately after a plan change.

### 3. Prepare a release candidate

- [ ] Reconcile the old **Just start** assertion in [#742](https://github.com/tryplover/Plover/pull/742) with the duration label. Run the full test suite in both build modes.
- [ ] Confirm the introductory price and trial terms. Check the published privacy notice against usage reporting and verify the AI endpoint status before making public claims.
- [ ] Keep Insights in test builds until rollout approval. Record the approved version and repeat the Free and Pro checks on the release package.

### 4. Keep parallel work separate

Track the [design review #735](https://github.com/tryplover/Plover/pull/735), [stopwatch #739](https://github.com/tryplover/Plover/pull/739), [task-linked stopwatch history #740](https://github.com/tryplover/Plover/pull/740), [timer presets #741](https://github.com/tryplover/Plover/pull/741) and [Phase 1 controls #743](https://github.com/tryplover/Plover/pull/743) separately. Before adding stopwatch time to Insights, agree how to count pauses and sessions that cross midnight. Scheduled website blocking still needs a separate scope and tests.
