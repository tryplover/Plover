# Sketched bird exploration (December 2026)

> **Picking this up? Read [HANDOFF.md](HANDOFF.md) first.**

The buddy art in `extension/src/ui/components/Buddy.tsx` felt "very generic and very AI". This folder holds the
exploration for a replacement: **a cute, hand-sketched bird**, inspired by two Pinterest references (a pair of
round pastel birds drawn in brown marker, and a loose pencil sketch of a small bird in flight).

Nothing here has been wired into the extension yet. These are design artifacts.

**Current pick: [`zd_pencil_v10`](renders/zd_pencil_v10.png)**, a round graphite-pencil bird, chosen by the owner
from all the directions below and then refined.

![Current pick](renders/zd_pencil_v10@2x.png)

How it looks in the on-page pill (30px, shown at 2x): ![pill](renders/zd_pencil_v10_pills2x.png)

The whole journey is laid out on a design canvas: https://claude.ai/artifact/C9k7gzf78ZVWYAYk1WeYSa
(the round-pencil v10 board isn't on it yet).

## How the work was done

Each candidate is drawn in code as SVG and rendered to a contact sheet showing:
- the big idle and celebrating poses;
- all six moods the buddy needs (`idle | working | focus | break | nudging | celebrating`, the
  `BuddyAnimationState` interface);
- the 30px on-page pill in every mood, on light and dark pages;
- the 16/32px toolbar icon.

Each round, designer agents drew and self-critiqued candidates. Independent review panels then scored them: an
art director, a product designer checking legibility and colour-blind safety, and first-time users. Their
critiques became the next round's brief. The briefs the designer agents worked from are in [`briefs/`](briefs/).

## The journey (key renders in `renders/`)

| Stage | Files | What happened |
| --- | --- | --- |
| Round 1–3 | `r1*`, `r2f_*`, `r3g_*` | Front-facing round chicks read as "generic kawaii sticker"; the band read as a belt or scarf. |
| Round 4–8 | `r4a_mask`, `r5a`, `r6_plover` … `r8_plover` | A real plover (eye mask, collar, orange legs). Recognisable, but the mask read as a "bandit", and later reviews called it "competent but generic". |
| Six directions | `xa_pencil_v5` (graphite), `xb_paper_v6` (torn paper), `xc_brush_v5` (sumi-e brush), `xd_minimal_v6` ("comma on stilts"), `xe_print_v5` (risograph) | Explored in parallel. The panels put the minimal comma-on-stilts first. |
| Finalists | `ya_hybrid_v5` (pencil), `yb_minimal_v8` (marker) | The comma-on-stilts bird drawn two ways. |
| Owner feedback | | Liked the old-Chinese feel of the brush, liked the pencil, and wanted **one round body**. |
| Round body | `za_xieyi_v4` (xieyi painting), `zb_inkpuff_v7` (ink-wash sparrow), `zc_inkpencil_v5` (pencil plus ink wash), `zd_pencil_v6` (round pencil), `rb_paper_v4`, `rd_minimal_v6`, `re_print_v5`, `rf_plover_v6` | Every direction as a round ball. **The owner picked `zd_pencil_v6`.** |
| Refining the pick | `zd_pencil_v9`, `ze_pencilvar_a/b/c`, `zd_pencil_v10`, `zd_pencil_v10t` | v9 polish. Variations: (a) tuft, (b) plover hint, (c) cosy eye. v10 = v9 + the cosy eye + a fixed celebrating pill and icon. v10t adds the tuft, which the reviewers advised against. |
| Wing fix | `zd_pencil_v11t` (with tuft), `zd_pencil_v11` | The owner felt the folded wing looked cut off at the end. It now sits fully inside the ball, with a closed, rounded, scalloped back end ([before/after](renders/zd_pencil_v11t_wing_before_after.png)). Options tried: `zd_pencil_v11t_a/b/c`. |
| Pencil-stroke styles | `zf_stroke_soft6b_v1`, `zf_stroke_fine_v1`, `zf_stroke_colour_v1`, `zf_stroke_scribble_v1` | The same v10t bird (geometry unchanged) in four mark-making styles: soft 6B, fine 0.3mm with hatching, coloured pencil, and a loose looping scribble ([side by side](renders/zf_stroke_compare.png)). All share `src/zf_stroke_base.cjs`. The `_v1` files have the v10t wing; the `_v2` files (on `src/zf_stroke_base_v2.cjs`) carry the v11 wing fix ([side by side](renders/zf_stroke_compare_v2.png)). |

## Open items on `zd_pencil_v10` (from the last review)

1. The 16px icon is still a speck: drop the legs and use a heavier outline.
2. The break and focus pills share the same closed-eye head; give break a droopy tilt and focus a determined squint.
3. Make the nudging eye on the big bird as big as the one in the pill.

## Re-rendering

Needs Node and Playwright with Chromium (`npm i playwright && npx playwright install chromium` outside the
cloud environment). From this folder:

```sh
node render.cjs src/zd_pencil_v10.cjs      # -> out/zd_pencil_v10.png (contact sheet)
node pills.cjs  src/zd_pencil_v10.cjs      # -> out/zd_pencil_v10_pills2x.png (30px pill row at 2x)
DSF=2 node render.cjs src/zd_pencil_v10.cjs # 2x sheet
```

`out/` is git-ignored. Every file in `src/` exports `{ name, idea, draw(mood, uid), glyph?(mood, uid), icon?() }`:
- `draw` returns SVG markup for a 200×200 viewBox;
- `glyph` returns markup for the 30px pill (100×100 viewBox);
- `icon` returns markup for the toolbar mark.

Shared helpers are `lib.cjs` and `ink.cjs`, plus a few direction-specific helpers in `src/`. Not every version in
`src/` has a committed render; run `render.cjs` on any of them.

## Next step

Port the chosen bird into `Buddy.tsx` behind the existing `BuddyAnimationState` moods. Write a plan in
`docs/plans/` first, and update `docs/DESIGN.md` §1.3 ("Current art").
