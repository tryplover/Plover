# Plover mascot exploration brief

## Product
"Plover" is a Chrome extension work buddy (Pomodoro timer, site blocker, focus mode, task breakdown).
The character appears in two places:
- **On every web page**, inside a small pill in the corner: a ~30px round face/glyph next to the timer
  (e.g. "18:42 ❚❚"). This is where users see it most. Must work on light AND dark sites.
- **In the toolbar popup / panel**, larger (120–260px), full body.

It must express six moods users can tell apart: `idle`, `working` (timer running), `focus` (focus mode),
`break`, `nudging` (a check-in is pending, wants attention), `celebrating` (task done).
It will be animated with CSS on SVG parts (blink, bob, hop, wing flap), so parts should be separable.

## What the owner wants
The old mascot "feels very generic and very AI". They want "a cute sort of sketched bird shape".
Their inspiration (look at both with the Read tool):
- `/tmp/claude-0/-home-user-Plover/8233166e-5646-58f1-bb80-69e3f5d9d413/images/1.png` — two round pastel
  birds drawn with a brown marker on a branch.
- `/tmp/claude-0/-home-user-Plover/8233166e-5646-58f1-bb80-69e3f5d9d413/images/2.png` — loose pencil
  sketch of a small bird flying.

What reviewers have rejected so far: generic kawaii chicks (round blob + dot eyes + blush = "sticker pack"),
uniform-weight vector lines with a wobble filter on top ("still reads as AI vector"), bands across the body
that read as a belt/scarf/moustache, heavy black masks that read as "bandit / judging me", and mood shown only
by tiny eye changes (invisible at 30px).

The current lead (for reference only — do NOT copy it; you are exploring something different):
`/tmp/claude-0/s/602141943577/scratchpad/loop/out/r7_plover.png`

## Harness (how to draw and render)
Work in `/tmp/claude-0/s/602141943577/scratchpad/loop/`. Write a CommonJS module at
`src/<prefix>_vN.cjs` (use only YOUR prefix; never touch other files) exporting:

```js
module.exports = {
  name: 'short title',
  idea: 'one or two sentences',
  faceBg: '#F4ECDC',            // optional, background of the pill face if no glyph
  draw(mood, uid) { return '<svg inner markup for viewBox 0 0 200 200>'; },
  glyph(mood, uid) { return '<inner markup for viewBox 0 0 100 100, include your own background disc>'; }, // optional but strongly recommended: a purpose-drawn 30px face
  icon() { return '<inner markup for viewBox 0 0 100 100>'; },   // optional 16/32px toolbar mark
};
```
- `mood` is one of: idle, working, focus, break, nudging, celebrating.
- `uid` is a unique string per rendered instance: suffix EVERY id you define (filters, clipPaths, gradients,
  patterns) with it, e.g. `id="f${uid}"`, or instances will clash.
- Helpers you may require: `require('../lib.cjs')` → `{ MOODS, filter, eye, zz, sparkles, star, bang }`;
  `require('../ink.cjs')` → `{ ink, organic }`. Read them first; you don't have to use them.
  SVG filters (feTurbulence, feDisplacementMap, feComposite, patterns, masks) are all fine.
- Render: `cd /tmp/claude-0/s/602141943577/scratchpad/loop && node render.cjs src/<file>.cjs`
  → `out/<file>.png` (big idle + celebrating, 6 moods at 112px, the 30px pill in all moods, dark page,
  16/32px icons). And `node pills.cjs src/<file>.cjs` → `out/<file>_pills2x.png` (needs `glyph`).
- LOOK at every render with the Read tool. Judge it harshly against the brief, then revise.
- Playwright + Chromium are preinstalled; don't install anything. Don't touch the git repo.

## Your deliverable
Iterate at least 3 versions (v1, v2, v3…), each a real visual change answering your own critique.
Return, in under 250 words: your best file path, a one-paragraph pitch of the direction, what you changed
across versions and why, and its honest weakest point.
