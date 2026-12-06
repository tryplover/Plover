# Mochi bird exploration

Front-facing Plover birds, from the owner's notebook sketch (`src/sketch.png`) to a solid-line bird called Mochi.
Nothing here is in the extension. The early pencil scripts use `../sketched-bird-exploration/src` (PR #647).

## Where it stopped (2026-12-06)

Mochi has a wide head with soft cheeks, sand wings, plain solid eyes and solid lines of uneven width, in brand colours.
Latest sheet: [`tall.png`](renders/tall.png), taller eyes at the width of "2 · Small". Open choices: eyes, head
proportions ([`heads.png`](renders/heads.png)), line V4 or V7 ([`vary.png`](renders/vary.png)).

Dropped by the owner: forehead creases, the Hamiboom look (`solid`), Duolingo and Angry Birds styles.
Keep to Plover's own style.

## Sheets, in order

explore, moods, soft-v, soft-m, solid-v, solid-m, dome-c, dome-s, pd, rest, head, face, wide, wings, blank, clean, vary,
eyes, heads, tall. `ui-mocks/` holds screenshots of earlier birds in the real extension, and the scripts that made them
(kept for reference: they expect to run from `extension/` in a throwaway checkout).

## Redraw a sheet

After `pnpm install`, from `src/`: `node tall.cjs && node shot.cjs ../renders/tall.png`. Set `PW_CHROMIUM_PATH` to use a
Chromium that Playwright did not install. `dome`, `soft`, `solid` and `prop` take an argument for which sheet to draw.
