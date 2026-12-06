# Handoff: the Mochi bird

Start here. Branch `design/mochi-bird`, local only (not pushed, no PR), built on PR #647's branch because the pencil
scripts use `../sketched-bird-exploration/src`. This is design exploration: nothing here is in the extension.

The main checkout hides `design/` (sparse checkout). Use a separate worktree and run
`git sparse-checkout set --no-cone '/*'` in it, or read files with `git show design/mochi-bird:<path>`.

## Where it stopped (2026-12-06)

The owner is choosing a new front-facing buddy, starting from their notebook sketch (`src/sketch.png`). The current bird
is **Mochi**: a wide head with soft cheeks, sand cap and wings, plain dark eyes with no shine, amber beak, and solid lines
of uneven width. Draw it with `src/tall.cjs` (`bird({...})`, styles in `L.V4` and `L.V7`).

The last request was "make the eyes higher while being the same width as small". See [`tall.png`](renders/tall.png):
T1 to T4 are taller eyes, U1 to U4 are eyes placed higher. **The owner has not picked one yet.**

## Waiting on the owner

| Choice | Options | Sheet | Claude's suggestion |
|---|---|---|---|
| Eyes | 2 · Small, T1 to T4, U1 to U4 | [tall](renders/tall.png) | T2 |
| Head | H1 to H10 | [heads](renders/heads.png) | H8 Baby or H9 Chubby |
| Line | V4 Brush or V7 Hand-drawn | [vary](renders/vary.png) | V4 |
| Line colour | ink green or soft brown | [vary](renders/vary.png) | soft brown |

After that: the six moods (`idle | working | focus | break | nudging | celebrating`), the 30px mini player, dark mode and
the 16px icon. None of these have been tried on Mochi.

## What the owner has said

- Stay close to Plover's brand: sage `#5E7F6B`, cream `#F3EEE1`, ink `#2F4236`, sand `#D9CFB4`, amber `#E3B55B` on the
  beak only. "Crazy" ideas must still be in Plover's style.
- Liked: the Mochi head, and poses that are not stiff and symmetrical ("the D poses", [pd](renders/pd.png)).
- Wanted changed: wings that blend into the body (now darker, full outline), shiny eyes (now blank), forehead creases that
  made it look old (gone), pencil texture (now solid lines), even line width (now uneven).
- Dropped: the Hamiboom look (`solid`, too similar and too cartoony), Duolingo and Angry Birds styles (deleted), and eight
  unrelated art styles (never committed). Don't bring these back.
- Messages to the owner are in Simplified Technical English, with pictures.

## Sheets, in order

explore, moods, soft-v, soft-m, solid-v, solid-m, dome-c, dome-s, pd (16 pencil variations), rest (less awkward poses),
head (things on the head), face, wide (Mochi starts here), wings, blank (eyes), clean (first solid lines), vary (uneven
lines), eyes, heads, tall. All in `renders/`.

`ui-mocks/` has screenshots of earlier birds in the real extension. Its scripts are for reference: they expect to run from
`extension/` in a throwaway checkout.

## Redraw a sheet

After `pnpm install`, from `src/`: `node tall.cjs && node shot.cjs ../renders/tall.png`. Set `PW_CHROMIUM_PATH` to a
Chromium if Playwright has none installed. `dome` (c/s), `soft` and `solid` (v/m) and `prop` (e = eyes, h = heads) take an
argument. The r1 script draws `explore` and r2 draws `moods`.
