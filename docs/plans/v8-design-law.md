# Plan: apply the Figma v8 design law to every screen

Status: in progress on branch `design/v8-foundations`. Delete this file in the PR that finishes it.

## Context

The Figma file `plover` (key `CG0ThRKNLXp5D4JfdJIKMI`), page **Foundations**, sets the law: **9 colours, 6 text styles, 8 spacing steps, 6 corner sizes**. Its "Check on real screens" section shows two v8 popup screens before and after the switch; the after versions use only these tokens. The rules are written up in `design/DESIGN.md`.

Already done (do not redo):

- `extension/src/ui/tokens.css` holds only the law's tokens.
- Every `var(--color-*)`, `var(--space-*)` and `var(--radius-*)` in the code has been renamed to the new names (old roles collapsed exactly as Figma's before → after mapping).
- `extension/src/ui/base.css` is converted.

## The law (tokens available)

Colours: `--color-bg-base`, `--color-bg-card`, `--color-bg-tab`, `--color-ink-strong`, `--color-ink-soft`, `--color-state-on`, `--color-timer-focus`, `--color-timer-break`, `--color-status-error`. Nothing else. Translucent versions via `color-mix(in srgb, <token> N%, transparent)` are allowed for scrims and hovers only.

Text styles (use the `font` shorthand, e.g. `font: var(--type-body);`, never separate font-size/weight/line-height/family):

| Token | Font | Size / line | Use |
| --- | --- | --- | --- |
| `--type-display` | Fredoka 600 | 32 / 1.1 | timers, page titles |
| `--type-title` | Fredoka 600 | 22 / 1.3 | screen and card titles |
| `--type-label` | Fredoka 600 | 16 / 1.3 | buttons, tabs, section titles |
| `--type-label-small` | Fredoka 600 | 14 / 1.3 | small buttons, planks, chips |
| `--type-body` | Nunito 600 | 14 / 1.5 | main text, inputs, helper text |
| `--type-caption` | Nunito 600 | 12 / 1.3 | timestamps, tags, eyebrows |

SemiBold (600) only: no other `font-weight` anywhere. Letter-spacing 0 (uppercase eyebrows may keep `text-transform`).
Mapping guide for literal sizes: Nunito/body text ≤12.5 → caption, 13–17 → body; Fredoka/display ≤14 → label-small, 15–18 → label, 19–26 → title, ≥27 → display. Text sized from a shape (the timer ring's `calc(var(--ring-size) * …)`) stays computed but uses weight 600 and the display family.

Spacing (`--space-4|8|12|16|24|32|48|80`): every gap, padding and margin uses one of these. Snap odd values to the nearest step (6→4 or 8, 10→8 or 12, 14→12 or 16, 18→16, 20→16 or 24, 28→24 or 32, 40→48, 64→48 or 80). 1–3 px nudges for optical alignment and negative overlap margins in the tab/sheet construction may stay.

Padding rules: popup card 16 all sides; full-page card (Settings, History, Welcome, blocked page) 24; card inside a card 12; settings row 12 top and bottom; button or input 16 at the sides; large standalone button 24 at the sides; small button or chip 12 at the sides; popup edge 16.

Radius (`--radius-4|8|12|16|24|full`), the bigger the thing the rounder: progress and timeline bars 4; checkboxes, chart bars 8; inputs, tabs, tiles, cards inside cards 12; cards, overlays, toast 16; popup, page panels, dialogs 24; buttons, toggles, pills full. `50%` for circles stays.

No drop shadows (`box-shadow` for elevation) on extension pages; inset box-shadows that draw rings inside round buttons may stay. Borders stay 3 px `--color-ink-soft` (2 px where already 2).

Not tokens, may stay: `--size-control` (44 px hit area), `--size-icon`, `--size-round-button`, component dimensions (widths/heights of fixed parts like the toggle, ring, bird), `--texture-grain`, the ink filter.

## Tasks (independent, disjoint files)

1. **Popup and panel:** `ui/components/Panel.css`, `Segmented.css`, `SignIn.css`, `Buddy.css`, `entrypoints/panel/panel.css`. Break timer states use `--color-timer-break`, focus uses `--color-timer-focus`.
2. **Full pages A:** `entrypoints/options/options.css`, `entrypoints/task-history/task-history.css`, `entrypoints/task-history/insights.css`. Full-page cards pad 24. Chart bars radius 8; focus bars `--color-timer-focus`, break bars `--color-timer-break` (replaces the stray `#e3b55b`).
3. **Full pages B and mini player:** `entrypoints/welcome/welcome.css`, `entrypoints/blocked/blocked.css`, `entrypoints/content/buddy.css`, `entrypoints/content/panel-frame.ts`. `buddy.css` runs in a shadow root: `tokens.css` now also declares on `:host`, so import it from `entrypoints/content/index.tsx` (`import "@/ui/tokens.css";` before `./buddy.css`) and replace every literal colour with tokens (`--player-*` locals become aliases of tokens). Fonts declared by `@font-face` do not load inside a shadow root; keep the families in the stack, system-ui fallback is fine.

Also grep each area's `.tsx` files for inline `style={{…}}` with literal colours, font sizes or radii and convert them.

## Verification

From the repo root: `pnpm typecheck && pnpm lint && pnpm test`, then `pnpm build` and `pnpm e2e` (the `popup-no-scroll` spec checks edge clearance and fit). `grep -rnE "#[0-9a-fA-F]{3,8}\b|font-size: [0-9]|font-weight: [^6]" extension/src --include=*.css` should list nothing outside `tokens.css`, `ui/bird/` and brand logos.
