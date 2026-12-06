# Handoff: sketched bird buddy

> **Superseded (2026-12-06):** the owner chose the **Mochi** bird instead. See
> [`design/mochi-bird-exploration/HANDOFF.md`](../mochi-bird-exploration/HANDOFF.md). This folder is kept as history.

For whoever picks this up next, human or Claude. Start here, then read [`README.md`](README.md) for the full
journey. Everything lives on branch `claude/exciting-knuth-q92e4v`, PR
[tryplover/Plover#647](https://github.com/tryplover/Plover/pull/647).

## Where things stand (December 2026)

- **The owner chose a direction:** the **round graphite-pencil bird**, one round body with head and body as a
  single ball, drawn in loose overlapping pencil passes with form-following hatching, a faint sand wash and a
  coral cheek. It came out of about 15 directions explored and judged by review panels; see the README.
- **Latest version: [`zd_pencil_v11t`](renders/zd_pencil_v11t@2x.png)** (with a small crown tuft), and
  [`zd_pencil_v11`](renders/zd_pencil_v11.png) (no tuft). v11 fixed the owner's last note, that the folded wing
  "feels cut off at the end": it now has a closed, rounded, scalloped end
  ([before/after](renders/zd_pencil_v11t_wing_before_after.png)).
- **Being explored:** the same bird in four pencil-stroke styles, all with the fixed wing
  ([side by side](renders/zf_stroke_compare_v2.png)):
  - `zf_stroke_soft6b_v2`: thick, smudgy, dark 6B with a rubbed shadow.
  - `zf_stroke_fine_v2`: thin 0.3mm lines with cross-hatching.
  - `zf_stroke_colour_v2`: a warm brown outline with sand and peach pencilled on. The designer's pick.
  - `zf_stroke_scribble_v2`: one looping gesture line.
- **Nothing is in the extension yet.** `extension/src/ui/components/Buddy.tsx` still draws the old egg bird.

## Decisions waiting on the owner

1. **Stroke style:** the original pencil (`zd_pencil_v11t`) or one of the four `zf_stroke_*_v2` styles, or a mix,
   e.g. coloured-pencil outline with soft-6B shading.
2. **Tuft or no tuft.** The owner was last looking at the tufted version. Reviewers advised against the tuft (it
   only shows at large size), but it's the owner's call.

## Known polish items (from the last review)

1. **16px toolbar icon:** still a speck. Drop the legs, thicken the outline, keep just the eye and beak.
2. **Break vs focus in the 30px pill:** both use a closed-eye head. Give break a droopy tilt and focus a
   determined squint, so they differ without the badge.
3. **Nudging eye** on the big bird should be as big as the one in the pill.
4. **Break pose:** the back end of the wing sits close to the tail and the two read as one shape.

## How the drawings are built

- Each file in `src/` exports `{ name, idea, draw(mood, uid), glyph(mood, uid), icon() }`:
  - `draw`: the full bird, 200×200 viewBox, used for the popup, panel and blocked page.
  - `glyph`: the 30px pill face, 100×100 viewBox, with its own mood-tinted disc and badge.
  - `icon`: the toolbar mark.
- Moods are the existing `BuddyAnimationState` values (`idle | working | focus | break | nudging | celebrating`,
  `extension/src/shared/types.ts`), so the art can drop in without behaviour changes.
- **Pill mood system:** each mood has a disc tint plus a white-rimmed badge in the top-right slot: progress arc
  (working), ◎ (focus), z (break), coral ring plus ! (nudging), ✦ (celebrating). Mood never relies on colour
  alone; reviewers checked colour-blind legibility.
- `zd_pencil_v11t.cjs` is self-contained. The stroke styles share `src/zf_stroke_base_v2.cjs` (the v11t
  geometry with pluggable mark-making); each style file only supplies its line, hatching, grain and wash.
- `render.cjs` and `pills.cjs` render any file to `out/` (git-ignored). See the README for commands.

## Porting it into the extension (next step)

Per `CLAUDE.md`, write a plan in `docs/plans/` first, and update `docs/DESIGN.md` §1.3 ("Current art") in the same
PR. Things the plan should cover:

- **Where each piece goes:**
  - `draw` replaces the SVG in `Buddy.tsx` (popup, panel, blocked page, welcome);
  - `glyph` is the face in the content-script mini player (`entrypoints/content/BuddyView.tsx`);
  - `icon` becomes `extension/public/icon/{16,32,48,128}.png`.
- **Bake the pencil texture.** The drawings use procedural SVG (feTurbulence grain, many tapered stroke passes
  generated at runtime). Running that in the content script on every page is a performance and size risk.
  Pre-render the strokes to static SVG paths at build time, or ship pre-rendered sprites per mood, rather than
  running the generators in the extension. The content script must stay draw-only (`docs/DESIGN.md` §2.3).
- **Animation:** keep the parts as separate groups (body, wing, tuft, eye, legs) so CSS can blink, bob and
  flap them. The mood poses (squash, lean, tilt, hop) can be CSS transitions between states.
- **Unique ids:** every filter, clipPath and gradient id is suffixed with a per-instance uid. Keep that (or use
  React's `useId`, as `Buddy.tsx` does today), or several buddies on one page will clash.

## How this was made

The bird was designed iteratively by Claude:
- drawing candidates in code;
- rendering contact sheets that show every mood, the 30px pill on light and dark pages, and the icons;
- having designer agents self-critique;
- scoring with independent review panels (an art director, a product designer checking legibility and
  colour-blind safety, and role-played users).

Each round's critique became the next brief ([`briefs/`](briefs/)). The design canvas with the whole journey is at
https://claude.ai/artifact/C9k7gzf78ZVWYAYk1WeYSa. It's public; boards for the round-pencil refinements (v9+) and
the stroke styles aren't on it yet, so use the renders in this folder.
