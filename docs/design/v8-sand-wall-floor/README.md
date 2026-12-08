# v8 popup restyle: sand, wall and floor

Design reference for restyling the toolbar popup (and the in-page panel, which shares it).
It comes from the v8 "faded and flat" exploration on the design canvas, which was inspired by Cats & Soup.
The agreed design is summarised in `docs/DESIGN.md` §9.17. This folder holds the detail.

| File | What it is |
| --- | --- |
| `index.html` | Static mock-up of three screens with a live bird. Open it in a browser; it needs `bird8.js` next to it. |
| `bird8.js` | The WebGL bird used in the mock-up (`startBird8(canvas, opts)`). **Reference only**, see "Not decided". |
| `now-idle.png`, `now-running.png`, `blocking.png` | Screenshots of the three screens. |

The mock-up is generated HTML with inline styles. Read it for values, not structure: build with the real components in `extension/src/ui/` and tokens in `ui/tokens.css`.

![Before a block](now-idle.png) ![During a block](now-running.png) ![Blocking tab](blocking.png)

## The one idea

The cream sheet inside the popup is split into a **wall** (top) and a **floor** (bottom), which is a deeper step of the same cream.
A soft, uneven edge runs between them, like the terracotta room in Cats & Soup.
The bird stands on the floor. Cards sit on the floor too, so they read as lighter things on a mid tone.

**That is the only change.** Buttons, tabs, the timer, switches and inputs keep the v8 look, and none of them gets a second tone.

The rule behind it, which should go into `DESIGN.md` §5.2 when this ships:
- A second tone is only for large areas where the boundary means something (wall and floor, sky and ground).
- Small controls stay one flat colour.
- An edge treatment goes on every button or on none.

An earlier sand version also added lips, patches and track changes. It was rejected as visual clutter.

## Layout (popup width 380 px)

- **Frame**
  - The outer tray is sand `#E2D9C7`.
  - Radius 24/26/23/25 px. The slightly uneven corners are intentional, a hand-cut feel.
  - Padding 14 px 12 px 12 px.
  - A 3 px ink border `#6B5545`, plus an inner hairline 6 px inside it (ink at 35% opacity).
- **Tabs** (Now, Tasks, Blocking) are folder tabs on top of the sheet. The gear plate (40 px) sits at the right.
  - Selected tab: wall colour `#EFE9DD`, text `#3F4E44`. It sits 6 px lower so it merges into the sheet.
  - Other tabs: wood `#D2B998`, text `#4A382C`.
  - All tabs have a 3 px ink border with no bottom edge, a 12 px top radius, and Fredoka 600 16 px.
- **Sheet**
  - Wall `#EFE9DD`, floor `#E6DBC6`.
  - Radius 16/18/17/15 px, padding 14 px, gap 14 px.
- **Floor edge**
  - A wavy path across the full width.
  - The path in a 360-wide box: `M0 y+6 C40 y-2 70 y+9 112 y+4 S190 y-3 236 y+5 S310 y+8 360 y+1 V…H0Z`.
  - Everything below the path is floor. Amplitude is about ±5 px, so it reads as hand-drawn, not as a sine wave.
- **Where the floor edge sits, by screen.** It belongs to the screen, not to a fixed height.

  | Screen | Edge at y (px from the top of the sheet) | What it does |
  | --- | --- | --- |
  | Now, before a block | ≈150 | Under the bird's feet, above "Ready when you are." The bird stands on the floor. |
  | Now, during a block | ≈62 | Just above the timer card. The bird peeks over the card from the floor. |
  | Blocking | ≈56 | Behind the top of the first card. Mostly hidden; it keeps the room consistent between tabs. |

- **Cards**
  - Surface `#F6F1E6`, a 3 px ink border, radius 18/22/19/21 px, padding 18 px, gap 14 px.
  - Cards keep one flat colour on the floor.
- **Paper grain**: a faint noise texture (SVG `feTurbulence`, about 14% alpha) over the sheet, cards and the page.
- **Ink wobble**: borders get a small SVG displacement filter (scale 1.8) so lines look drawn.
  - This is optional polish. Drop it if it costs performance in the content-script panel.

## Colours (light theme, faded v8 palette)

| Role | Hex |
| --- | --- |
| Ink (borders, icons) | `#6B5545` |
| Wall (sheet, selected tab) | `#EFE9DD` |
| Floor | `#E6DBC6` |
| Card surface | `#F6F1E6` |
| Input fill | `#FAF6EE` |
| Tray / frame | `#E2D9C7` |
| Wood (tabs, blocked-site planks) | `#D2B998` / `#D8C2A6` |
| Text, primary | `#3F4E44` |
| Text, secondary | `#77614F` |
| Brand / moss button, switch on | `#BCCDBF` |
| Forest (pause plate) | `#4E5F53` |
| Timer ring fill / track | `#93A898` / `#E6DECE` |
| Shell filled | `#EBCDB6` |

Map these onto the existing tokens; don't add parallel ones:
- wall → `--color-bg-page`
- card → `--color-bg-surface`
- floor → a new `--color-bg-floor`
- moss → `--color-action-brand-bg`

Check contrast as §5.1 and §5.2 require. Text on the floor and on moss must still pass.

## Type

The mock-up uses **Fredoka 600** for headings, tabs and buttons, and **Nunito 600–800** for body text, loaded from Google Fonts.
- The extension bundles Lexend and must not fetch fonts: the outbound allowlist is §6.
- Either bundle Fredoka and Nunito (OFL) or keep Lexend. That is a decision for the build session to raise.

## Not in this design / not decided

- **Dark theme**: not drawn. The likely approach is to keep the same two-step idea with forest tones, but it needs a design pass first.
- **Tasks tab**: not drawn. Follow the same rules: wall on top, floor under the cards.
- **The bird**
  - `bird8.js` is a canvas/WebGL exploration of the chosen bird.
  - The extension's buddy follows §5.1's art rules and the `BuddyAnimationState` interface.
  - Swapping renderers is out of scope here. Use the existing `Buddy` component, standing on the floor edge.
- **Shell shelf** ("Block 3 of 5 · 2 shells today"): this is gamification, which comes after launch (CLAUDE.md scope). Leave it out of the build.
- **Bird peeking over the timer card**: a nice touch, but it changes the running-screen layout. Confirm it with the owner before building it.
