# Plan: the chosen bird in the extension

Status: ready to build. One PR (`claude/bird-redesign`, base `main`). Art only: no state, message,
permission or host changes.

## Context

On 2026-12-04 the founder chose a redesigned bird on the design canvas "Plover mini player variants"
(Bird page, artboard "The chosen bird"). It replaces the round "corner sitter" art in
`extension/src/ui/components/Buddy.tsx`. The animation-state interface
(`BuddyAnimationState = idle | working | focus | break | nudging | celebrating`) does not change, so
every caller (Panel, BlockingView, blocked page, welcome, mini player face) keeps working.

What changes:

| Part     | Now (shipped)                                     | Chosen bird                                                                 |
| -------- | ------------------------------------------------- | --------------------------------------------------------------------------- |
| Body     | circle `cx128 cy142 r100`, cream `#F3EEE1`        | egg path (taller, bottom-heavy), same fill and `#D9CFB4` 5px outline        |
| Belly    | none                                              | light belly ellipse `#FAF6EC`, clipped to the inside of the egg              |
| Brows    | none                                              | two soft sand strokes; height and tilt change with state; never angry       |
| Eyes     | ink pills / arcs / slits per state                | round white eyes `rx21 ry24.5`, pupil `r9.5` ink, one white highlight        |
| Lids     | none                                              | Done: smiling lower lid. Paused: half-closed upper lid                       |
| Beak     | amber triangle `M113 146 H143 L128 168 Z`         | same shape, moved down: `M116 152 H140 L128 170 Z`                          |
| Wings    | ellipses `rx18 ry35` at x25 / x231                | 85%: `rx15.3 ry29.8` at x27.1 / x228.9, same y176 and ±22° angle             |
| Shadow   | `cy256`, opacity .75                              | `cy262`, opacity .55                                                         |
| Feet     | unchanged                                         | unchanged                                                                   |

Do not reintroduce slit eyes or small pupils. The bird must stay original (no likeness to any
existing cartoon character).

## Reference SVG (viewBox `0 0 256 280`)

Idle ("rest"), exported from the canvas generator. Colours: SAND `#d9cfb4`, INK `#2f4236`,
CREAM `#f3eee1`, BELLY `#faf6ec`, AMBER `#e3b55b`, WHITE `#ffffff`.

```svg
<ellipse cx="128" cy="262" rx="70" ry="9" fill="#d9cfb4" opacity=".55"/>
<ellipse cx="108" cy="244" rx="11" ry="6" fill="#d9cfb4" stroke="#2f4236" stroke-opacity=".28" stroke-width="3"/>
<ellipse cx="148" cy="244" rx="11" ry="6" fill="#d9cfb4" stroke="#2f4236" stroke-opacity=".28" stroke-width="3"/>
<ellipse cx="27.1" cy="176" rx="15.3" ry="29.8" transform="rotate(22 27.1 176)" fill="#d9cfb4" stroke="#2f4236" stroke-opacity=".28" stroke-width="3"/>
<ellipse cx="228.9" cy="176" rx="15.3" ry="29.8" transform="rotate(-22 228.9 176)" fill="#d9cfb4" stroke="#2f4236" stroke-opacity=".28" stroke-width="3"/>
<path d="M128 40 C190 40 230 92 230 150 C230 212 186 246 128 246 C70 246 26 212 26 150 C26 92 66 40 128 40Z" fill="#f3eee1" stroke="#d9cfb4" stroke-width="5"/>
<defs><clipPath id="e0"><path d="M128 42.5 C188 42.5 227.5 93 227.5 150 C227.5 210 185 243.5 128 243.5 C71 243.5 28.5 210 28.5 150 C28.5 93 68 42.5 128 42.5Z"/></clipPath></defs>
<g clip-path="url(#e0)"><ellipse cx="128" cy="232" rx="78" ry="56" fill="#faf6ec"/></g>
<g transform="translate(0 -4.5)">
  <path d="M80 112 Q92 107 104 111" fill="none" stroke="#d9cfb4" stroke-width="7" stroke-linecap="round"/>
  <path d="M176 112 Q164 107 152 111" fill="none" stroke="#d9cfb4" stroke-width="7" stroke-linecap="round"/>
</g>
<ellipse cx="92" cy="132" rx="21" ry="24.5" fill="#ffffff" stroke="#d9cfb4" stroke-width="2.5"/>
<circle cx="92" cy="133" r="9.5" fill="#2f4236"/><circle cx="95.325" cy="129.675" r="2.9" fill="#ffffff"/>
<ellipse cx="164" cy="132" rx="21" ry="24.5" fill="#ffffff" stroke="#d9cfb4" stroke-width="2.5"/>
<circle cx="164" cy="133" r="9.5" fill="#2f4236"/><circle cx="167.325" cy="129.675" r="2.9" fill="#ffffff"/>
<path d="M116 152 H140 L128 170 Z" fill="#e3b55b" stroke="#e3b55b" stroke-width="8" stroke-linejoin="round"/>
```

Differences in the other canvas expressions (draw order: lids go right after their eye, before the beak):

- **Focus:** brows `M80 111 Q92 106 104 110` / `M176 111 Q164 106 152 110`; both pupils and
  highlights move `+2` in x (looking slightly right, toward the time).
- **Done (happy):** brows `M80 104 Q92 99 104 103` / `M176 104 Q164 99 152 103` (raised). Lower lid
  per eye, left eye shown (right eye: add 72 to every x):
  `<path d="M67 160.5 L67 138 Q92 126 117 138 L117 160.5 Z" fill="#f3eee1"/>`
  `<path d="M70 138 Q92 127 114 138" fill="none" stroke="#d9cfb4" stroke-width="2.5" stroke-linecap="round"/>`
- **Paused (sleepy):** brows `M80 119 Q92 111 104 115` / `M176 119 Q164 111 152 115` (drooping).
  Upper lid per eye, left eye shown (right eye: add 72 to every x):
  `<path d="M68 134 A24 27.5 0 0 1 116 134 Z" fill="#f3eee1" stroke="#d9cfb4" stroke-width="2.5"/>`

## State mapping

| `BuddyAnimationState` | Eyes / pupils         | Brows    | Lid            | Body motion (keep current CSS)              |
| --------------------- | --------------------- | -------- | -------------- | ------------------------------------------- |
| `idle`                | centred               | rest     | none           | breathe                                     |
| `working`             | look `+2`, blink      | focus    | none           | breathe; face glance (existing keyframes)   |
| `focus`               | look `+2`             | focus    | none           | `scale(.86)`, wings down 8px (existing)     |
| `break`               | centred               | sleepy   | upper (Paused) | breathe; head tilt −9°; "z" extra (existing) |
| `nudging`             | centred               | happy    | none           | head tilt 6°; right wing waves; dots extra  |
| `celebrating`         | centred               | happy    | lower (Done)   | wings up ±40°; hop; sparks extra            |

## File-by-file changes

### 1. `extension/src/ui/components/Buddy.tsx`

- Keep the component signature, `LABEL`, the wrapper `div`, the `.plover-buddy--<state>` class,
  `role="img"`, the extras group (`x-z`, `x-dots`, `x-spark`) and the feet unchanged.
- Add `BELLY = "#FAF6EC"` and `WHITE = "#FFFFFF"`.
- Shadow: `cy="262"`, `opacity={0.55}`.
- Wings: the 85% ellipses above, still inside `.plover-buddy__wing .plover-buddy__wl/__wr`.
- Replace the head circle in `.plover-buddy__headg` with the egg path, then the clipped belly.
  **The clip-path id must be unique per instance** (the popup renders several buddies): use
  `const clipId = useId()` and `clipPath id={clipId}` / `clipPath={\`url(#${clipId})\`}`.
- Replace the four eye groups (`e-pill`, `e-arc`, `e-happy`, `e-sleepy`) with:
  - `.plover-buddy__brows` (one `<g>` with the two rest-brow paths). States move it with CSS
    `transform`, see step 2; do not draw four brow sets.
  - `.plover-buddy__eyes` (blink target): for each eye a white ellipse, then a
    `.plover-buddy__pupil` `<g>` with the pupil and highlight circles.
  - `.plover-buddy__lid-up` (two upper lids) and `.plover-buddy__lid-low` (two lower lids, fill +
    line), each hidden by default.
- Beak: `M116 152 H140 L128 170 Z`, after the lids.
- No dark-mode colours: the bird is the same art in both themes (as now).

### 2. `extension/src/ui/components/Buddy.css`

- Remove the rules for `e-arc`, `e-happy`, `e-pill`, `e-sleepy`.
- `.plover-buddy__lid-up, .plover-buddy__lid-low` start at `opacity: 0` with the existing 0.4s
  opacity transition (add them to the hidden list next to `.plover-buddy__extras > g`).
- `.plover-buddy__brows` and `.plover-buddy__pupil`: `transform-box: view-box`,
  `transition: transform 0.4s ease`.
- Brows: the rest brows are the default. Approximate the other brow shapes by translation only:
  focus `translateY(-1px)`, happy `translateY(-8px)`, sleepy `translateY(6px)`. (The canvas also
  tilts the sleepy brows slightly; a small `rotate` per brow is optional — keep it if it reads well,
  drop it if it looks angry.) To allow a per-side tilt, give each brow path its own class
  (`__brow-l`, `__brow-r`) with `transform-origin` at its inner end (104 107 / 152 107).
- Pupils: `working` and `focus` → `.plover-buddy__pupil { transform: translateX(2px) }`.
- Blink: move `plover-buddy-blink` from `.plover-buddy__e-pill` to `.plover-buddy__eyes`
  (`transform-origin: 128px 132px`) for `working` only.
- Lids: `break` → `.plover-buddy__lid-up { opacity: 1 }`; `celebrating` →
  `.plover-buddy__lid-low { opacity: 1 }`.
- Wing pivots move with the smaller wings: `.plover-buddy__wl { transform-origin: 38px 149px }`,
  `.plover-buddy__wr { transform-origin: 218px 149px }` (the top of each wing).
- `.plover-buddy__headg` `transform-origin` → `128px 143px` (centre of the egg).
- Keep every keyframe (breathe, glance, zz, wave, hop) and the reduced-motion block.

### 3. Mini player face — `extension/src/entrypoints/content/buddy.css`

The clip (`.plover-player-face-clip`, 36 px / 28 px idle) crops the bird to its face. The eyes moved
down about 10 units (y122 → y132) and the beak 4–6 units. Check the D phase-colour pill in every
state at 1×; if the beak or eyes touch the clip edge, adjust only `.plover-player-face .plover-buddy`
`margin-top` (now `3px`) so that brows, both eyes and the beak are inside the circle. No other
player change in this PR.

### 4. `docs/DESIGN.md`

- §1 (the line "Current art: the round "corner sitter" bird"): change to "Current art: the egg-bodied
  bird with a light belly, round eyes and soft brows (chosen 2026-12-04)".
- §5 (Visual design), next to the Buddy page reference: one bullet listing the art rules — round
  white eyes with a large centred pupil, brows never angry, expressions by lids (Done lower lid,
  Paused upper lid), egg body, light belly, wings at 85%.
- §10 changelog: `2026-12-04: the buddy art is redrawn as the chosen bird (egg body, light belly,
  round eyes, soft brows); states and behaviour do not change (§1, §5).`
- Do not run prettier on DESIGN.md (see the `plover-*` skills).

### 5. Plan file

Delete `docs/plans/bird-redesign.md` in the same PR.

## Tests and verification

- No logic changes, so no new unit tests (CLAUDE.md: skip TDD for UI). If a test queries the old
  eye classes, update it.
- `pnpm typecheck && pnpm lint && pnpm test` from the repo root, green.
- `pnpm build`, then `pnpm e2e` (at least `buddy.spec.ts`, `mini-player.spec.ts`,
  `buddy-size.spec.ts`, `popup-flow.spec.ts`). Take screenshots with the `shot()` helper of:
  the popup Now view (idle), the mini player in idle / focus / break / paused, the blocked page,
  and a celebrating buddy. Take the same shots on `main` first for the "before" set.
- Check every state at small size (the 28 px idle clip) and in dark mode.
- PR: before/after screenshots uploaded to the `pr-media` branch under `<PR#>/` and embedded with
  raw.githubusercontent URLs; this touches no load-bearing path, but update DESIGN.md anyway (§1/§5).

## Delegation

One task, one Haiku implementer (steps 1–5), then a skeptic review subagent that compares the
screenshots with the canvas artboard "The chosen bird" and checks: unique clip id, no angry brows,
lids aligned to the eyes, wing pivots, reduced motion, the mini-player crop, and the DESIGN.md diff.
