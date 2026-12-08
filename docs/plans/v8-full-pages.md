# v8 on the full pages (Blocked, Settings, History, Welcome)

The popup and in-page panel are on v8 "sand, wall and floor" (DESIGN §5.1, the
Plover Design System). The extension's full-tab pages still use the v8 colours
and fonts but none of its shapes: no room, flat solid-bordered cards, old
switches, a forest main button, drop shadows, a pill tab switch. This plan
brings each page into the same room.

Stack (ordinary PRs, each base = the branch below):

1. `claude/v8-room-shell` (base `main`): shared room CSS + `Room` component, applied to the **Blocked** page.
2. `claude/v8-settings` (base 1): Settings page.
3. `claude/v8-history` (base 1): History page.
4. `claude/v8-welcome` (base 1): Welcome page.

PRs 2–4 touch disjoint files and can be built in parallel.

## Rules every page follows (from the design system)

- Body: the sand tray (`--color-bg-tray` + `--texture-grain`), never cream.
- Content sits in one **sheet**: wall `--color-bg-page` on top, floor `--color-bg-floor` below a hand-drawn edge (`floorPath(y)`), 3 px wobbling ink border (`filter: url(#ink8s)`), `--radius-sheet`; 14 px padding in the popup, 24 px padding and 18 px gap on full pages.
- The page heading (Fredoka 600, 28 px, `--color-text-primary`) and the bird live on the **wall**; cards live on the **floor**.
- Cards are `.plover-card` (cream, hand-cut corners, wobbling 3 px ink). Card titles are `.plover-card-title` (Fredoka 600 20, sentence case). No uppercase section labels on cards; a 12/700 uppercase label is allowed only as a small eyebrow above a page heading.
- One main action per screen in moss (`.plover-btn-brand`); everything else cream (`.plover-btn-secondary`). Forest (`.plover-btn-compact`) is only the play/pause plate, so no page button uses it.
- No drop shadows anywhere. No two-tone controls.
- Switches are the popup's `.plover-toggle` (62 × 36 switch, row is one `<label>`; reuse `ToggleRow` where it fits).
- Dividers inside a card: `.plover-divider` (2 px dashed decorative), never a solid line.
- Folder tabs: the popup's `.plover-tabs` / `.plover-tab`.
- `<InkFilter />` once per page (the `Room` component renders it).
- Keep every behaviour, label, role, id and test hook as it is: this is a restyle. Copy changes only where listed below.

## PR 1 — `claude/v8-room-shell`

**Files**

- `extension/src/ui/components/Room.tsx` (new):
  - `export function floorPath(y: number): string` — move it from `Panel.tsx` and import it there.
  - `export function Room({ floorY, className, children, tabs }: { floorY: number; className?: string; children: ReactNode; tabs?: ReactNode })` renders `<InkFilter />`, then `tabs` (if any), then `<div className={"plover-sheet " + className}>` containing the floor `<svg className="plover-floor" viewBox="0 0 360 1400" preserveAspectRatio="none" aria-hidden="true"><path d={floorPath(floorY)} /></svg>` and `children`.
- `extension/src/ui/base.css`: move the sheet rules out of `Panel.css` into a shared `.plover-sheet` class (the current `.plover-view` block, its `::before`/`::after`, `.plover-floor`, `.plover-floor path`, and the "children above the floor" rule), and move `.plover-tabs` / `.plover-tab*` rules there too. In `Panel.tsx` give the view `className="plover-view plover-sheet"`; `.plover-view` in `Panel.css` keeps only what is popup-specific (flex: 1, `[hidden]`). Add `.plover-page` (body-level layout: tray background with grain, `min-height: 100vh`, `padding: 32px 16px 48px`, `box-sizing: border-box`) and `.plover-page-title` (Fredoka 600 28/1.25, margin 0). The popup must render pixel-identical: compare `tests/e2e/.screens` before/after.
- `extension/src/entrypoints/blocked/main.tsx` + `blocked.css`:
  - `<main className="plover-page blocked">` → a `Room` (max-width 440, centred vertically and horizontally) with `floorY` so the standing bird's feet sit on the edge (bird box 130 × 169, `Buddy placement="stand"`; start at `floorY = 24 + 160` and tune by screenshot).
  - On the floor: the existing card (`.plover-card blocked-card`), heading `h1` in Fredoka 600 20.
  - "Back to work" / "Close tab": `.plover-btn-brand` (was forest compact). "Continue to …" link (peek flow): `.plover-btn-brand` look too. Secondary buttons stay cream.
  - Same treatment for the "focus is over" / not-blocked state at the top of `Blocked()`.
  - `PeekDialog.tsx`: no shadow; card look matches `.plover-card`.
- `docs/DESIGN.md`: §5.1 bullet "Full pages" with the rules above; new §9.18 "v8 on the full pages" listing Settings, History and Welcome as separate bullets separated by blank lines (later PRs edit only their own bullet); §11 changelog line. Blocked page shipped in this PR.

## PR 2 — `claude/v8-settings`

`extension/src/entrypoints/options/main.tsx`, `options.css` only.

- Body `.plover-page`. Layout ≥900 px: section nav (200 px) on the sand to the left, a `Room` (max 640) on the right; below 900 px the nav stays hidden.
- Wall: `<h1 className="plover-page-title">Settings</h1>` (was "Plover settings"); `floorY` ≈ 70 so the edge sits just under the heading and the first card overlaps it.
- Nav links: Fredoka 600 16, `--color-text-wood`; hover/focus a wood-plank chip (`--color-bg-plank`, `--radius-control`).
- Each section is a `.plover-card` with an `h2.plover-card-title` in sentence case ("Focus", "Blocking", "Where Plover appears", "Calendar", "Appearance", "Keyboard shortcut", "Account"). Keep ids/anchors and the `aria-labelledby` wiring.
- Rows: separated by a 2 px dashed `--color-border-decorative` line (not a solid 1 px line); title Fredoka 600 17; help/sub text Nunito 600 13 `--color-text-secondary`.
- Switches: replace the custom `.switch` with the `.plover-toggle` markup (the whole row is the `<label>`; title + optional description on the left). Keep accessible names identical so `tests/e2e/settings.spec.ts` passes unchanged.
- Steppers: − and + are 40 px cream plates (3 px ink, `--color-bg-surface`, round) with the `Icon` minus/plus (add a `minus` icon to `Icon.tsx` if missing); the value is Fredoka 600 18 in a 52 px-wide input with no visible border until focus; unit "min" in Nunito 13 secondary.
- Segmented controls (size, meeting warning, theme): one 3 px ink pill outline, segments separated by 2 px ink lines, unselected cream with `--color-text-primary`, selected **moss** (`--color-action-brand-bg`, `--color-text-on-brand`), Fredoka 600 15, height 44.
- Add buttons in the site inputs: cream `.plover-btn-secondary` (the card has no single main action); "Connect", "Change shortcut", "Sign out" cream.

## PR 3 — `claude/v8-history`

`extension/src/entrypoints/task-history/*.tsx`, `task-history.css` only.

- Body `.plover-page`; a column max 720 centred.
- The Stats/Tasks switch becomes folder tabs (`.plover-tabs` / `.plover-tab`, same roles and keyboard handling) sitting on top of a `Room` (pass them via `tabs`).
- Wall: eyebrow "History" (12/700 uppercase secondary), `h1.plover-page-title` "What you've done", the summary line (Nunito 600 15 secondary). `floorY` puts the edge just under the summary line.
- Floor: each stats group / chart / task group is a `.plover-card`; charts use `--color-ring-fill` for bars and `--color-bg-quiet` for tracks, ink 2 px axes only if they exist today; search field is the 50 px input style.
- Footer actions: "Download CSV", "Download JSON" cream; "Clear history" danger outline (`.plover-btn-danger`); the clear-confirm block is a `.plover-card`.
- Check with seeded data (see `tests/e2e/history.spec.ts` + `seed.ts`) and with no data.

## PR 4 — `claude/v8-welcome`

`extension/src/entrypoints/welcome/*.tsx`, `welcome.css` only.

- Body `.plover-page`; a `Room` max 520 centred.
- Progress segments sit on the sand above the sheet: 6 px tall pills, done/current `--color-progress-fill`, upcoming `--color-bg-wood`, 3 px gap (keep their ARIA).
- Wall: the standing bird (`placement="stand"`), feet on the floor edge.
- Floor: the step card as a `.plover-card` — no box-shadow. Eyebrow label stays (12/700 uppercase), step heading Fredoka 600 22, body Nunito 15.
- Each step's main button moss `.plover-btn-brand`; Back/Skip cream; links stay links. The sign-in step reuses `SignIn` as is.

## Verify (each PR)

- `pnpm typecheck && pnpm lint && pnpm test` from the repo root.
- `pnpm build`, then the page's e2e spec(s):
  `cd extension && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome pnpm exec playwright test <spec> --trace off`
  (`blocked.spec.ts`, `settings.spec.ts`, `history.spec.ts`, `popup-flow.spec.ts` for PR 1's popup regression).
- Screenshot the page at 1100 × 900 (and 600 wide) and compare against the rules above; contrast of any new text/background pair ≥ 4.5:1.
