# Plover overhaul review · 12 December 2026

Baseline d19d202 on main. This is a proposal. The product spec remains in docs/DESIGN.md. The December 3 comparison images predate the current panel. Findings below use current source, design references and the actual icon assets. A live visual pass in an extension-enabled Chromium remains outstanding.

## What should a user see first?

Keep the three destinations Now, Tasks and Blocking. Keep the bird and the warm palette. The largest opportunity is reducing the number of things competing with the next action in a 380 × 600 popup.

| Surface | Finding and proposed change | Acceptance check |
| --- | --- | --- |
| Now, idle | Panel.tsx places CalendarNext before task entry, then the focus switch and CalendarHint below. Give the task field and Start the strongest contrast. Collapse ordinary calendar information to a line. Expand only a real conflict. Move connection prompts to Settings after dismissal. | A long event title and a wrapped task leave Start reachable without scrolling. |
| Running and break | TimerControls and taskCard reverse order at check-in. Reserve a stable position for the clock and pause control. Move focus deliberately to the check-in question on transition. | Pause never moves under a pending click. Keyboard users can complete or skip the check-in and resume. |
| Blocking | Manual blocking and focus-owned blocking look similar but have different lifetimes. Show the reason and stop condition beside the switch. | Turning off Focus preserves manual blocking. A free-plan limit still permits removing existing sites. |
| In-page buddy | Preserve the small player. Closing the panel should return focus to the exact launcher. | Escape, tab navigation, reduced motion and a page with its own shortcuts work together. |
| Sign-in and welcome | Persistent labels help when autofill replaces placeholders. The onboarding tooltip uses 11px text. Keep essential instructions visible without hover. | Test autofill, keyboard-only sign-in, error recovery and 200% zoom. |
| History and Settings | The day chart uses 11px values and 12px labels. Use the caption token as a floor, expose a text equivalent and use the same duration controls in Settings and onboarding. | Seven days fit with long values in both themes. Selected day is recognizable without color. |
| Icon | The face crop in #732 makes the eyes and beak larger. It loses the sage frame and body silhouette. Prefer the face for the toolbar. | Compare 16 and 32px against light and dark chrome before approving the store asset. |

## Engineering sequence

1. Capture current popup and in-page screenshots from the same build in light and dark themes. Include idle, running, check-in, signed-out, long text, missing site access and calendar conflict. Keep scroll and keyboard assertions alongside images. Recheck issue #721 against Panel.css, which already hides outer overflow and the inner scrollbar. Check for clipped content before adding CSS.
2. Split the 507-line Panel.tsx by view. Keep navigation, focus restoration and toast announcements in one shell. Extract Now first, preserving the shared popup and in-page implementation. Test focus after every transition. Keep one state subscription.
3. Consolidate the 706-line base.css and 732-line Panel.css by responsibility. Keep shared controls in base, move view rules beside their components and map repeated small type to tokens.css. Preserve isolated content-script styles. Reconcile design/HANDOFF.md with current asymmetric radii and tray colors before treating the older proposals as current specifications.
4. Separate timer transition calculations from alarm, notification and storage effects. Use one nonnegative elapsed pause value for both accounting and just-five scheduling. Cover backward clock changes, duplicate alarms, overdue pause, worker restart and manual blocking in combination.
5. Keep plan enforcement in the worker. Verify cached entitlements on account switch, offline startup, downgrade with existing sites and an upgrade while the popup is open. Decide whether AI suggestions remain before revising onboarding, product copy and pricing together.
6. Run a combined candidate through frozen install, typecheck, lint, coverage, build and Playwright. Verify real Google consent separately with configured redirect URLs. Green unit tests cannot establish either browser behavior or provider configuration.

## All 27 open PRs at review time

Checks change. Recheck the latest head before merging. Clean means no observed integration blocker in the individual branch at inspection time. It does not imply approval.

| PRs | Remaining work |
| --- | --- |
| #686, #688 | Both individually clean. Together they conflict in resumeTimerNow. Keep #688 scheduling and clamp the elapsed pause used for phasePausedMs as in #686. Test both before merging the second. |
| #678, #679, #661, #702 | Playwright failed. Inspect first failing tests and traces on current main, then rerun. Failure logs were inaccessible here. Do not assume flakiness even for #702. #661 also needs a real OAuth check. |
| #679, #689 | Design check failed. Both now have no-design-change. Verify the rationale and trigger a fresh check. #689 is draft and needs the Escape focus check. |
| #726 → #727 → #731 | #726 conflicts in DESIGN.md, worker, messages, storage, types and reconcile. Reconcile the plan model first. Retest each draft against its updated parent and retarget after the parent lands. Avoid releasing enforcement before explanations are available. |
| #728 | Draft conflicts in DESIGN.md. Decide whether to retire suggestions, then align setup docs, privacy copy and tests with that decision. |
| #649, #650 | Both update the same Playwright and Prettier versions. Prefer green #649, which also updates lint-staged. Verify frozen install and retire #650 after confirming no unique changes. |
| #703, #704 | Green drafts. Verify names after autofill and switch state with keyboard input. Mark ready after review. |
| #733, #734 | Local regressions passed. Wait for pending Playwright results. |
| #705, #706 | Clean. Review queued sign-in writes and listener registration under repeated worker startup. |
| #696, #680 | Clean at recheck. Exercise reconnect during refresh and late alarms together. |
| #685, #664, #677 | Clean. Verify clearing the active task suppresses stale prompts and stopping a timer preserves manual blocking. |
| #732 | Green. Confirm the small icon treatment above. |
| #624, #645 | Clean documentation changes. Keep competitor ideas separate from approved requirements. Check the workflow guidance against current repository instructions. |

## Local integration evidence

Combined #733, #734, #732, #702, #703, #704, #705, #706, #696, #689, #686, #685, #680, #679, #678, #677, #664 and #661 on the baseline. All 651 tests passed. Adding #688 with the resolution above produced 654 passing tests. Both candidates passed typecheck, lint and production build. No remote PR branches were modified. These runs exclude the plan stack, AI removal, dependency and standalone research/workflow changes. They do not clear failed remote checks.
