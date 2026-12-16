# Catch-up: work done and roadmap (2026-12-16)

A summary of one working session, and the order of the next work. The
design doc ([DESIGN.md](DESIGN.md)) stays the source of truth for how
Plover works. This file only records status and priorities. Delete it, or
update it, when the work below is done.

## 1. Work done in this session

| PR | What | Status |
|---|---|---|
| [#747](https://github.com/tryplover/Plover/pull/747) | Popup content stays clear of card edges | Merged |
| [#748](https://github.com/tryplover/Plover/pull/748) | Timer ring readable in dark mode | Merged |
| [#749](https://github.com/tryplover/Plover/pull/749) | `wait-after-break` e2e no longer races the runner's speed | Open, CI green, ready to merge |

### #747: Popup edge spacing

- Problem: in the popup, text and controls were too close to card edges.
  The Stop button was 4 px from the timer card's right edge, the task card
  had 8 px top and bottom (from #746), and other cards had 14 px against a
  rounded corner of about 20 px.
- Fix: popup cards use the standard 18 px card padding. The popup timer
  ring is 136 px (was 152 px), and the round Pause/Start button is 54 px
  (was 62 px), so Skip, Pause and Stop fit. The calendar hint lines up
  with the card content.
- New rule in DESIGN.md §5.2: "Keep content clear of edges".
- New check: `popup-no-scroll.spec.ts` fails if text or a control is
  closer than 14 px to a card edge.
- Known cost: the 600 px popup has about 20 px less height for the step
  list in the running view. With a long task, only one step shows at a
  time. See roadmap item 3.

### #748: Dark mode timer ring

- Problem: in dark mode, the ring track and the ring centre were the same
  colour (`#243329`). A paused or empty ring became one dark disc.
- Fix (option "A + B"): new token `--color-ring-track` (`#4e5b4d` in dark,
  unchanged in light), and the ring centre uses the card colour. Work fill
  is 4:1 against the track and break fill is 6.2:1.
- New rule in DESIGN.md §5.2: "Parts of a shape stay distinct in both
  themes".

### #749: Flaky Playwright test

- Problem: `wait-after-break › waits for Start by default` failed 5 times
  in a week on unrelated PRs. The test seeded a break that ended 8 s later
  and then opened the popup. On CI the popup can take about 8 s to open,
  so the break had already ended.
- Fix: the test seeds a 60 s break and ends it on demand. The footgun is
  in the `plover-testing` skill.

### Review of the `chatgpt-threads` branch (#746)

#746 refines the popup (Start shows its minutes, Resume for parked
tasks, plain blocked-site names, thin step scrollbar), applies the Stats
range to all of Stats, and adds a preview-only **Insights** tab
(28-day calendar, streak, peak hour, top tasks, weekly comparison). CI
passes. What it still needs is in roadmap item 3.

## 2. Open work today

```mermaid
flowchart LR
  main --> P726["#726 plan model"] --> P727["#727 enforce limits"] --> P731["#731 upsell UI"]
  P731 --> P751["#751 7-day trial"]
  P731 --> P737["#737 Pro stopwatch"]
  P731 --> P746["#746 popup + Insights"]
  main --> P739["#739 Phase 1 stopwatch"] --> P740["#740 task time"] --> P741["#741 presets"] --> P742["#742 test builds"] --> P743["#743 design system"]
  main --> P749["#749 e2e fix"]
  main --> P750["#750 bird shader stall"]
  main --> P735["#735 design review doc"]
```

Note: #737 and #739 both add a stopwatch. One of them has to go.

## 3. Roadmap (in order)

1. **Merge #749** (CI green).
2. **Review and merge #750**: a store user on v0.3.1 saw Chrome freeze
   when the bird first drew. This is a live user bug, so it comes before
   new features.
3. **Finish #746 (popup + Insights)**
   - When #746 is rebased, remove its `padding-block: var(--space-2)` rule
     on the running task card. The #747 edge test fails on it.
   - Top tasks: the same title can show more than once, because time is
     grouped by task ID. Group by title.
   - Running view: give the step list its height back (move **Mark task
     done** into the timer card, or show a "+N more steps" line).
   - Pro gate: replace the `WXT_PRO_PREVIEW` build flag with the plan from
     #726. Free users see the last 7 days, and Pro users see the full
     history. Add a short upsell for free users. Then remove the flag, its
     CI step and its DESIGN.md note.
   - Move the new §5.2 bullet from #746 into the bullet list.
   - Consider splitting #746: popup refinements first, then Insights.
4. **Paywall stack**: #726 → #727 → #731 → #751 (trial). Prices are
   $1.99 a month and $14.99 a year, with no lifetime plan. Pro includes
   unlimited blocked sites, custom block lengths, the stopwatch and
   Insights. Merge bottom-up with the async merge endpoint (see the
   `plover-git-safety` skill).
5. **Decide on one stopwatch**: #737 (Pro, on the paywall stack) or the
   Phase 1 stack #739–#743. Close the other one.
6. **Dark mode follow-ups** (not started):
   - The 3 px cream outlines are the brightest thing on dark screens.
     Consider a softer outline colour in dark mode.
   - History cycle bars use a fixed amber `#e3b55b` for short breaks. It
     is not a token and is only 1.7:1 on the light card (graphics need
     3:1). Long breaks use the outline colour.
   - Primary buttons ("Add steps", "Add", "Resume") are only 1.8:1 against
     the dark card.
7. **Two rare e2e failures** (2 of about 60 runs each):
   `blocked.spec.ts › Back to work skips the site…` and
   `buddy-keyboard.spec.ts › Tab reaches it…`. To find the cause, a
   session needs the CI screenshots, which are stored on
   `productionresultssa1.blob.core.windows.net`.
8. **Client feedback issues**: #568 (Skip starts a break with no notice,
   Stop and Save for later do the same thing) and #586 (Settings steppers
   are plain text boxes).
9. **Planned features**: #622 (finish "Just 5 min"), #621 (weekly goal,
   weekly recap, wrap-up), #619 (store listing).
10. **Decisions needed**: #617 (blocked-site attempts in History), #618
    (buddy bond), #623 (new-tab companion), #646 (shorter onboarding),
    #735 (design review and overhaul plan). #662 (pricing research) can be
    closed, because the prices are decided.
11. **Dependabot**: #744 and #745 were closed without a merge. Check that
    the next weekly run opens new ones and that they pass.
