# Brief: Mochi in different cartoon and animation styles

The owner asked: "start with the variation and build out potential Plover mockups from that by exploring
different styles of cartoon/animated characters."

**Start from** the suggested Mochi: `renders/pick.png` (the green card) and `renders/style-base.png`. Front-facing
round bird, big head (H8 Baby), sand cap, cream face and belly, darker sand wings with a full outline, two plain
dark eyes, amber beak, soft cheeks, small feet. Also look at `src/sketch.png` (the owner's notebook sketch) and
`renders/pd.png` (the owner liked the "D · Pose" row: relaxed, not stiff or symmetrical).

**Your job:** redraw this same character in ONE animation style, so it still reads as Mochi but clearly belongs
to that style, and show it inside Plover.

## Rules from the owner (strict)

- Stay in Plover's brand: sage #5E7F6B, cream #F3EEE1, ink #2F4236, sand #D9CFB4, amber #E3B55B (beak only).
  A style may add tints of these, but no new hue families.
- Eyes stay plain and dark, without big shiny highlights. No forehead creases.
- Wings stay darker than the body with a clear edge, never blending into it.
- Poses are relaxed and uneven, not stiff and symmetrical.
- Don't copy or imitate a specific existing character, film, show, studio or game (no recognisable characters,
  logos or signature designs). Work in a general style or genre only. Never Duolingo, Angry Birds or the
  rejected "Hamiboom" look (thick even outline, flat cartoony fills; see `renders/solid-v.png`).

## Harness

Write `src/style_<yourname>.cjs` (use only your own file names) exporting:
```js
module.exports = { name, idea,
  bird(mood, uid) { /* inner SVG markup for viewBox "0 0 200 200": the full bird */ },
  face(mood, uid) { /* inner SVG markup for viewBox "0 0 100 100": the head for the 30px mini player, no background disc */ } };
```
`mood` is one of `idle | working | focus | break | nudging | celebrating`. Each needs its own pose and face:
- working leans in, as if writing;
- focus is calm and concentrating, not grumpy;
- break is resting or dozing;
- nudging wants attention: a wave, a "!";
- celebrating is a hop with wings up.

Suffix every SVG id (filter, clipPath, gradient, pattern) with `uid`. You may read and reuse code from
`src/mochi.cjs` (copy it, don't edit it) or draw from scratch.

Render: `cd src && node mockframe.cjs style_<yourname>.cjs` → `renders/style-<yourname>.png`. The sheet shows the six
moods, the Plover popup in light and dark with the bird, and the mini player in every mood on light and dark
pages. Look at every render with the Read tool, judge it harshly against this brief, and revise: at least
3 versions. Keep earlier versions as `style_<yourname>_v1.cjs` etc. The 30px face must stay readable on both
pages.

Don't edit other files, don't commit, and don't install anything (Playwright is available).

Report in under 200 words: your file, a one-paragraph pitch, what changed across versions, and the honest
weakest point.
