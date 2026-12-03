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

## Mini player: open points (answer in its own plan, before PR 6c)

- **Idle state.** With no timer, does the player show a **Start** control, a small
  buddy face, or hide until a timer starts?
- **Nudges and check-ins.** Today these appear in the buddy's speech bubble. In the
  player they need a place: a second line on the player, or the player expands by
  itself.
- **Controls.** Time and pause/resume for sure. Skip and stop stay in the expanded
  view, so one click on a small target cannot end a block.
- **Buddy art.** The round corner sitter (selected 2026-10-04) now appears in the
  expanded view, the popup and the blocked page, not on every page. Its six-state rig
  is still needed for those places.
- **Privacy is unchanged.** The content script still draws only Plover UI and reads
  nothing from the page; the player gets the same display-only data as the buddy.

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
