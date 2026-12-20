---
name: plover-ui-styling
description: Use when styling Plover's extension pages (popup, panel, Settings, History, Welcome, blocked page) in the v8 look and hitting a link styled as a button (`<a class="plover-btn-brand">`) that renders with no border, radius or font, a `<dialog class="plover-card">` showing a dark ring around its border.
---

# Plover UI styling

## Overview

Footguns from building the v8 "sand, wall and floor" pages. The rules themselves are in `docs/DESIGN.md` §5.1 (Full pages) and §5.2; the shared parts are `ui/components/Room.tsx` and `ui/base.css`.

## Quick reference

| Symptom | Fix |
| --- | --- |
| `<a className="plover-btn-brand">` (or any `.plover-btn-*`) has no border, radius or Fredoka font | The base button look is on the `button` element selector in `ui/base.css`, not on the classes. Give the link the border, radius, font and min-height in the page's CSS (see `.blocked-link` in `entrypoints/blocked/blocked.css`). |
| A `<dialog className="plover-card">` shows a dark ring around its border | That is the browser's default dialog border. Set `border: 0` (and `overflow: visible` so the `::after` ink border isn't clipped). |
| Dragging the buddy does nothing when it shows the still image (no WebGL): the pointer drag is cancelled | An `<img>` inside the drag handle starts the browser's native image drag, which fires `pointercancel`. Set `draggable={false}` on the fallback `<img>` in `ui/components/Buddy.tsx` (`buddy-keyboard.spec.ts` "a drag never opens" catches it when e2e runs without WebGL) |
| A tall sheet shows a band of wall colour again below y = 1400 | `.plover-floor` is a fixed 1400 px SVG; `.plover-sheet` paints `--color-bg-floor` below 1400 px with a gradient. Keep that if you change the sheet background. |
| Adding a row to the signed-out popup makes `popup-no-scroll.spec.ts` "signed out popup fits the frame" fail by a few px | The signed-out popup has almost no spare height. Keep extra in-flow links compact (`padding: 0`, 14 px, negative block margin under `.plover-surface-popup`; see `.signin-forgot` in `SignIn.css`). |
| A page test uses `getByRole("switch")` / `aria-checked` and a `.plover-toggle` checkbox fails it | A plain checkbox has neither: set `role="switch"` and `aria-checked` on the input (see the Settings `Toggle`). |
| A 40 px round plate renders 44 px tall or off-centre | Global `button` sets `min-height: 44px` and `padding: 0 20px`; give the plate explicit `width`, `height`, `min-height` and `padding: 0`. |
| A modifier class on a blocklist row (e.g. `.plover-blocklist-locked > span`) has no effect | `.plover-blocklist li > span` (0,1,2) outranks `.x > span` (0,1,1). Scope the modifier under the list: `.plover-blocklist .plover-blocklist-locked > span`. |
| `min-height: 100vh` / `max-height: 30vh` in the popup bound nothing and the popup scrolls past 600 px | `vh` inside an action popup is circular (the popup is sized by its content, capped at 600 px). Give `.plover-surface-popup` an explicit `height: 600px`, hide `html`/`body` overflow, and let one list per view scroll inside its card (`.plover-card-fill` > `.plover-scroll`, `min-height: 0` all the way down). |
| A `<section hidden className="plover-card">` stays visible | `.plover-card` sets `display: flex`, which beats the `hidden` attribute. Add `.x .plover-card[hidden] { display: none }` (see `.settings-card[hidden]` in `options.css`). |
| A new button in the popup timer card wraps its label or pushes the task card down so only 2 steps show | The popup timer card's right column is 178 px wide and the card height is `max(ring, column)`. Every px added there comes out of the step list. Keep the column at about the ring height (`--ring-size` 132, round button 46, secondary buttons 36 with `nowrap`, gap 8) and give the 36 px buttons a `::before { inset: -4px 0 }` hit area for the 44 px rule. Override the global `.plover-panel .plover-card.plover-timer ... > .plover-btn-secondary` rule with a higher-specificity selector. Check `popup-no-scroll.spec.ts` (3 of 4 steps fully inside the task card) |
| A scrolling list that keeps the current item in view (ResizeObserver + `fit`) jumps back after the user scrolls, e.g. when an "N more" cue disappears and the list grows | The resize callback re-ran `fit` and undid the user's scroll (flaky e2e: clicked item not in view). Pin once the user scrolls (wheel, pointer, touch, the cue click) and skip `fit` while pinned; un-pin when the current item or the item count changes (`ActiveSteps.tsx`) |
| Welcome step slide: a flash of the old step at the end, or frame strips that show only the final state | The slide animations use `fill: "forwards"` and are cancelled in the same task that removes the inert clone; without the fill the track snaps back for a frame. In a Playwright strip, `await` a `setTimeout(0)` after `click()` before `document.getAnimations()` (React commits after the click returns), then pause and set `currentTime`. A test that clicks Back right after Next must wait for `.welcome-step` count 1: clicks during the slide are ignored. |
| `popup-no-scroll` e2e `tooClose` lists the Quick add chips (`+ tiktok.com`) after merging `main` into a branch with the long-blocklist test | `main` dropped the popup card padding override (14 to 18 px), so a full blocking card squeezes the chips to under 14 px from the card edge. Keep `.plover-surface-popup .plover-card-fill:has(.plover-blocklist) { padding-block: 14px }` in `Panel.css`. Scope it to the blocking card: on every `.plover-card-fill` it also grows the running task card so all 4 steps fit and `popup-no-scroll`'s "1 more step ↓" cue never shows |
| A sheet's ink border and floor show up mid-popup, cutting through a card, after a control takes focus (focus-mode calendar conflict) | `overflow: hidden` still lets `focus()`/`scrollIntoView` scroll the box, and the sheet's absolute `::after` border and `.plover-floor` scroll with its content. `.plover-sheet` uses `overflow: clip`, which cannot scroll; make the content fit instead (`focus-conflict.spec.ts` asserts the view's `scrollTop` is 0) |
| A button's outline is cut off while hovered or pressed (popup Blocking list "Remove") | Any `overflow` other than visible clips on every side, and hover/press scale a button past its box. Scrolling lists use `.plover-scroll`, which pads 8 px inside and takes it back with a -8 px margin; give any new clipping box the same room (`settings.spec.ts` checks a hovered Remove keeps 5 px) |

### Resize observer undoes the user's scroll

**Symptom:** In the popup's step list, clicking "1 more step ↓" scrolled to step 4, then the list jumped back to step 1 (e2e `toBeInViewport` on step 4 failed about half the time).
**Root cause:** The cue disappears once nothing is hidden, so the list grows, its `ResizeObserver` fires and `fit` scrolls the current step back into view.
**Fix:** `ActiveSteps` keeps a `pinned` ref, set on wheel, pointer-down, touch-move and the cue click. `fit` returns early while pinned. The effect that runs when the current step or the step count changes clears it.
