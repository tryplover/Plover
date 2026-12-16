---
name: plover-ui-styling
description: Use when styling Plover's extension pages (popup, panel, Settings, History, Welcome, blocked page) in the v8 look and hitting a link styled as a button (`<a class="plover-btn-brand">`) that renders with no border, radius or font, a `<dialog class="plover-card">` showing a dark ring around its ink border, or a 1 px white nick on a sheet's right edge.
---

# Plover UI styling

## Overview

Footguns from building the v8 "sand, wall and floor" pages. The rules themselves are in `docs/DESIGN.md` §5.1 (Full pages) and §5.2; the shared parts are `ui/components/Room.tsx` and `ui/base.css`.

## Quick reference

| Symptom | Fix |
| --- | --- |
| `<a className="plover-btn-brand">` (or any `.plover-btn-*`) has no border, radius or Fredoka font | The base button look is on the `button` element selector in `ui/base.css`, not on the classes. Give the link the border, radius, font and min-height in the page's CSS (see `.blocked-link` in `entrypoints/blocked/blocked.css`). |
| A `<dialog className="plover-card">` shows a dark ring around the wobbling ink border | That is the browser's default dialog border. Set `border: 0` (and `overflow: visible` so the `::after` ink border isn't clipped). |
| A tall sheet shows a band of wall colour again below y = 1400 | `.plover-floor` is a fixed 1400 px SVG; `.plover-sheet` paints `--color-bg-floor` below 1400 px with a gradient. Keep that if you change the sheet background. |
| A page test uses `getByRole("switch")` / `aria-checked` and a `.plover-toggle` checkbox fails it | A plain checkbox has neither: set `role="switch"` and `aria-checked` on the input (see the Settings `Toggle`). |
| A 40 px round plate renders 44 px tall or off-centre | Global `button` sets `min-height: 44px` and `padding: 0 20px`; give the plate explicit `width`, `height`, `min-height` and `padding: 0`. |
| A modifier class on a blocklist row (e.g. `.plover-blocklist-locked > span`) has no effect | `.plover-blocklist li > span` (0,1,2) outranks `.x > span` (0,1,1). Scope the modifier under the list: `.plover-blocklist .plover-blocklist-locked > span`. |
| `min-height: 100vh` / `max-height: 30vh` in the popup bound nothing and the popup scrolls past 600 px | `vh` inside an action popup is circular (the popup is sized by its content, capped at 600 px). Give `.plover-surface-popup` an explicit `height: 600px`, hide `html`/`body` overflow, and let one list per view scroll inside its card (`.plover-card-fill` > `.plover-scroll`, `min-height: 0` all the way down). |
| A 1 px light nick on the right edge of a sheet in screenshots | Edge of the `ink8s` displacement filter on the `::after` border; present in the popup too. Not a layout bug. |
| `popup-no-scroll` e2e `tooClose` lists the Quick add chips (`+ tiktok.com`) after merging `main` into a branch with the long-blocklist test | `main` dropped the popup card padding override (14 to 18 px), so a full blocking card squeezes the chips to under 14 px from the card edge. Keep `.plover-surface-popup .plover-card-fill { padding-block: 14px }` in `Panel.css` |
