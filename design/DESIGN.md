# Plover design law

The visual rules every Plover screen follows. They mirror the **Foundations** page of the Figma file **plover** ([CG0ThRKNLXp5D4JfdJIKMI](https://www.figma.com/design/CG0ThRKNLXp5D4JfdJIKMI/plover), team h55fang's team) and are implemented one-to-one in [`extension/src/ui/tokens.css`](../extension/src/ui/tokens.css).

**9 colours, 6 text styles, 8 spacing steps, 6 corner sizes.** Nothing else.

When Figma and code disagree, Figma's Foundations page wins: change it there first, then here and in `tokens.css` in the same PR. Product behaviour, layout principles and accessibility rules stay in [`docs/DESIGN.md`](../docs/DESIGN.md) §5.

## 1. Colour

Nine colours, grouped by what they are used on. Each has a light and a dark value; the theme picks one with `light-dark()`.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--color-bg-base` | `#e2d9c7` | `#1c2820` | App and page background, the floor, tracks, wells |
| `--color-bg-card` | `#f6f1e6` | `#2f4236` | Cards, panels, inputs, the wall, active tab, button labels on green |
| `--color-bg-tab` | `#d2b998` | `#3f4e44` | Inactive tabs, site chips, divider lines |
| `--color-ink-strong` | `#3f4e44` | `#f6f1e6` | Text that sits on a coloured fill (`state/on` buttons, chosen slider option, current Settings item, unchosen tabs, where brown would fall under 4.5:1), focus ring, a chosen day label |
| `--color-ink-soft` | `#705a49` | `#d2b998` | **All ordinary text** (body, headings, titles, links, labels), outlines (all control borders), long breaks |
| `--color-state-on` | `#bccdbf` | `#3f4e44` | Toggles and options that are switched on; the one primary button |
| `--color-timer-focus` | `#6a8472` | `#bccdbf` | Focus time: ring, timeline, progress, charts |
| `--color-timer-break` | `#e8a33d` | `#e8a33d` | Break time |
| `--color-status-error` | `#9a453c` | `#e7b6ae` | Delete buttons, error messages |

Rules:

- Use a token, never a hex value. The only literal colours in the extension are the bird art (`ui/visuals/bird/`) and third-party logos.
- **Text is brown; colour is for accents.** Ordinary text is `--color-ink-soft`. The accent colours (`--color-timer-focus`, `--color-state-on`, `--color-timer-break`) are kept for visuals and calls to action: the timer ring, chart bars, the round play/pause button (`--color-timer-focus`), CTA buttons, the chosen option. Never colour a heading or paragraph with an accent.
- A translucent tint of a token (`color-mix(in srgb, var(--color-ink-strong) 40%, transparent)`) is allowed for scrims and hover washes, never as a new standing colour.
- Green means "on" or "go": `--color-state-on` marks one primary action per surface and switched-on controls. Red means destructive. Orange means break.
- Two parts of one shape never share a colour in either theme (ring band and centre, track and fill, well and card).

### Old roles → law (for reading old code and designs)

| Old v8 role | Now |
| --- | --- |
| `bg/tray`, `bg/floor`, `bg/quiet`, `ring/track` | `bg/base` |
| `bg/page` (wall), `bg/surface`, `bg/input`, `action/compact-fg` | `bg/card` |
| `bg/wood`, `bg/plank`, `border/decorative` | `bg/tab` |
| `text/primary`, `text/wood`, `text/plank`, `text/on-brand`, `action/compact-bg`, `focus` | `ink/strong` |
| `text/secondary`, `border/control` | `ink/soft` |
| `action/brand-bg` | `state/on` |
| `progress/fill`, `phase/focus`, `ring/fill` | `timer/focus` |

## 2. Typography

Fredoka for headings and buttons, Nunito for reading. **SemiBold (600) only.** Letter-spacing 0. Both fonts are bundled.

| Token | Font | Size / line height | Used for |
| --- | --- | --- | --- |
| `--type-display` | Fredoka | 32 / 110% | Timers, page titles |
| `--type-title` | Fredoka | 22 / 130% | Screen and card titles |
| `--type-label` | Fredoka | 16 / 130% | Buttons, tabs, section titles |
| `--type-label-small` | Fredoka | 14 / 130% | Small buttons, planks, chips |
| `--type-body` | Nunito | 14 / 150% | Main text, inputs, helper text |
| `--type-caption` | Nunito | 12 / 130% | Timestamps, tags, eyebrows |

Rules:

- Set text with the shorthand: `font: var(--type-body);`. Never set `font-size`, `font-weight`, `line-height` or `font-family` on their own.
- The one exception is text drawn inside a fixed shape (the timer ring readout), which is sized from the shape so it never crosses its edge; it keeps the display family and weight.
- Eyebrows and section labels are caption, uppercase.

## 3. Spacing

Gaps between things. Multiples of 8, with 4 and 12 for tight spots.

| Token | px | Used for |
| --- | --- | --- |
| `--space-4` | 4 | Tight only: a label under its control, icon groups |
| `--space-8` | 8 | Inside a group: buttons side by side, icon and text |
| `--space-12` | 12 | Tight only: rows, chips, small cards |
| `--space-16` | 16 | Between items in a card |
| `--space-24` | 24 | Between cards on full pages |
| `--space-32` | 32 | Between sections |
| `--space-48` | 48 | Page margins |
| `--space-80` | 80 | Outer margin of wide pages |

## 4. Padding

Space inside things, from the same scale.

| Thing | Padding |
| --- | --- |
| Popup card | 16 on all sides |
| Full-page card (Settings, History, Welcome, blocked page) | 24 on all sides |
| Card inside a card | 12 on all sides |
| Settings row | 12 above and below |
| Button or input | 16 at the sides |
| Large standalone button | 24 at the sides |
| Small button or chip | 12 at the sides |
| Popup edge | 16 on all sides |

Text and controls never sit closer to a card's edge than its padding.

## 5. Corner radius

The bigger the thing, the rounder it is.

| Token | px | Used for |
| --- | --- | --- |
| `--radius-4` | 4 | Progress and timeline bars |
| `--radius-8` | 8 | Checkboxes, chart bars |
| `--radius-12` | 12 | Text buttons, inputs, tabs, tiles, cards inside cards |
| `--radius-16` | 16 | Cards, overlays, toast |
| `--radius-24` | 24 | Popup, page panels, dialogs |
| `--radius-full` | 999 | Toggles, round and icon buttons, pills |

Circles (icon buttons, the play/pause plate, the ring) use `50%`.

## 6. Lines, depth and texture

- Control and card outlines are 3 px `--color-ink-soft` (progress tracks 2 px). **Every line is smooth:** no filter or displacement roughens an outline, divider or ring.
- Dividers inside a card are the dashed `.plover-divider` in `--color-bg-tab`.
- **No drop shadows.** Separation comes from colour (card on base), outline and spacing. Inset rings inside round buttons are part of the button, not elevation.
- Surfaces carry the subtle `--texture-grain` noise. It is texture, not colour.

## 7. Option slider

A choice between a few modes is one slider, everywhere: a track with `--radius-16` corners (the thumb's 12 plus the 4 px padding, so corners stay concentric), a 3 px outline and 4 px inner padding on `--color-bg-base`, and a thumb shaped like a Button: `--size-button` tall, `--radius-12` corners, a 2 px `--color-ink-soft` outline and `--color-state-on` fill. The thumb slides to the chosen option (260 ms ease-out on position and width); with reduced motion it moves at once. The Settings nav uses the same slide for its current item, but in a container (`--color-bg-card` fill, 2 px `--color-ink-soft` outline, `--radius-12`) with brown text. Both use `ui/hooks/useSlidingThumb.ts`. Labels are label (16 px), `--color-ink-soft` unchosen and `--color-ink-strong` chosen.

The Settings stepper uses the same track, holding a button-shaped − and + and the value with its unit between them, centred together for any value.

## 8. Components

UI is built from shared components in `extension/src/ui/`, grouped by purpose. Use them; never hand-roll their markup.

| Folder | Components |
|---|---|
| `buttons/` | `Button` (`variant`: secondary, brand, compact, danger, text, add), `IconButton` (needs `label`), `RoundButton` |
| `tabs/` | `TabList` (roles, roving focus, arrow keys), `FolderTabs` (the folder-tab header) |
| `cards/` | `Card` (`div`), `SectionCard` (`section`), both with an optional `title`; `EmptyState`, `Toast` |
| `controls/` | `Segmented` (option slider), `ToggleRow` (switch) |
| `visuals/` | `Buddy`, `bird/`, `Room` (floor), `TimerRing`, `Progress`, `Icon` |
| `panel/`, `tasks/`, `timer/`, `blocking/`, `calendar/`, `signin/`, `plan/` | the popup and in-page panel features |

Page-only pieces live beside their page: Settings rows in `entrypoints/options/rows.tsx`, History's `components/` and `charts/`, the mini player's `content/PlayerControls.tsx`.

## 9. Sizes that are not tokens

These are component dimensions, not part of the scale: `--size-control` (44 px minimum hit area), `--size-icon` (20 px), `--size-round-button` (62 px play/pause plate), `--size-button` (36 px: text buttons, text inputs and chips all share it with `--radius-12` corners, a 2 px outline and 12 px side padding), the 62 × 36 toggle, the 26 px checkbox, the popup's 380 × 600 frame and the bird.

## 10. Checking a change

- `grep -rnE "#[0-9a-fA-F]{3,8}\b|font-size: [0-9]|font-weight: [^6]" extension/src --include=*.css` lists nothing outside `tokens.css`.
- Look at the screen in both themes, and at its emptiest state (paused, zero progress, empty list).
- Compare against the matching frame on the Figma page **v8 · Screens (from code)**.
