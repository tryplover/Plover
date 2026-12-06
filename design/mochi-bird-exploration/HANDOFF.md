# Handoff: the Mochi bird

Start here. Branch `design/mochi-bird` (pushed), built on PR #647's branch because the pencil
scripts use `../sketched-bird-exploration/src`. This is design exploration: nothing here is in the extension.

The main checkout hides `design/` (sparse checkout). Use a separate worktree and run
`git sparse-checkout set --no-cone '/*'` in it, or read files with `git show design/mochi-bird:<path>`.

## Decision (2026-12-06): Mochi is Plover's design

The owner chose **Mochi** as the buddy design: "I love the Mochi design ... I want to use it as our design now."
The chosen look is the suggested Mochi in [`pick.png`](renders/pick.png): **H8 Baby head, T2 eyes, V4 Brush line,
soft brown line** (the `LOOK` object in `src/pose.cjs` and `src/pose-wings.cjs`), with the six moods in
[`mochi-moods.png`](renders/mochi-moods.png). This replaces the earlier pencil-bird pick in
`design/sketched-bird-exploration/`.

**Raised wing: W1 Mitten** (chosen 2026-12-06 after the animation, over W4 Flap; W7/W8 ruled out). Nudging waves one
small round wing in front of the body; celebrating pumps both mittens with a hop. It is now in `src/pose.cjs`
(`MOODS.nudging` and `MOODS.celebrating`), and `pose.cjs` now carries the wing shapes from `pose-wings.cjs`. See the
redrawn [`mochi-moods.png`](renders/mochi-moods.png), and the motion in
[`mochi-wings-anim.mp4`](renders/mochi-wings-anim.mp4) (bottom row, also `.gif`, drawn by `src/animate.cjs`).

The style explorations (rubber hose, mid-century, etc.) were not chosen; the plain Mochi line stays.

## Logo: B, deeper in the corner (chosen 2026-12-06)

Mochi peeks from the bottom-right corner of the sage square, both eyes open, large, with the same brown brush line as the
character. See [logo-chosen](renders/logo-chosen.png); files `logo/plover-mochi-*.svg`, drawn by `logo/peek.cjs`. How the
owner got there: [logo-options](renders/logo-options.png), [logo-peek](renders/logo-peek.png),
[logo-peek-eyes](renders/logo-peek-eyes.png). The extension icons are not changed yet (rollout PR 5). **Open:** on cream pages the corner
vanishes, so B may need a thin edge ([logo-edge](renders/logo-edge.png)); the owner has not answered. The other open
questions are at the end of `docs/plans/mochi-rollout.md`.

## History: before the decision (2026-12-06)

The sections below are older than the decision above. Where they say a choice is open, the decision above wins.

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

## Added after the handoff (2026-12-06, cloud session)

- **Decision sheet** [`pick.png`](renders/pick.png) (`src/pick.cjs`): the suggested Mochi (H8 Baby, T2 eyes, V4 Brush,
  soft brown) next to one-change alternatives (ink green, H9, U3, V7). **The owner has not picked yet.**
- **Moods on the suggested Mochi** (`src/pose.cjs`, all look settings in one `LOOK` object): the six moods in relaxed,
  uneven poses plus every pose control ([mochi-moods](renders/mochi-moods.png)); the 30px mini player and dark mode,
  with a thin cream edge suggested for dark pages ([mochi-pill](renders/mochi-pill.png)); three icon options
  ([mochi-icon](renders/mochi-icon.png)). The 16px icon still blurs: it needs a hand-made, pixel-aligned PNG.
- **Six animation styles** from the suggested Mochi, at the owner's request ("explore different styles of
  cartoon/animated characters"). Brief: [`STYLES-BRIEF.md`](STYLES-BRIEF.md). Overview: [styles-overview](renders/styles-overview.png).
  Each style has a full sheet `renders/style-<name>.png` with all six moods, the Plover popup in light and dark, and
  the mini player on light and dark pages:
  - `rubberhose`: 1930s noodle limbs, a boiling ink line. The wings can read as arms.
  - `midcentury`: 1950s flat shapes, colour off-register from a thin line. The 30px face looks a little smudged.
  - `softanime`: a thin brown line, one cel shadow, quiet slice-of-life props (tea, a leaf). The style vanishes at 30px.
  - `stopmotion`: a clay body with fingerprints, felt wings with stitches, bead eyes. Moods look alike at 30px.
  - `picturebook`: gouache colour, a crayon line off the colour. The working notebook is muddled with the wing.
  - `pixel`: a 32×32 sprite and a 16×16 mini head. The crispest at 30px; it loses its edge in the dark popup.
  - `base`: the suggested Mochi unchanged, for comparison.
- **Tools:** `src/mockframe.cjs` puts any `style_<name>.cjs` (exports `bird(mood, uid)` for a 0 0 200 200 viewBox and
  `face(mood, uid)` for 0 0 100 100) into the Plover mockup sheet: `cd src && node mockframe.cjs style_<name>.cjs`.
  `src/styles-overview.cjs` draws the comparison. `src/snap.cjs` screenshots with the extension's Playwright or a global one.

**Waiting on the owner now:** which style to take forward (or none, keeping the plain Mochi), plus the four choices in
the table above.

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
