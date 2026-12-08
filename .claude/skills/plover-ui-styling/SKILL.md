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
| A 1 px light nick on the right edge of a sheet in screenshots | Edge of the `ink8s` displacement filter on the `::after` border; present in the popup too. Not a layout bug. |
