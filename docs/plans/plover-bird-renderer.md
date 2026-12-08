# Plan: ship the locked Plover bird as the buddy renderer (§9.17 follow-up)

Stacked on PR #651 (`feat/v8-sand-wall-floor`). Source: `docs/design/plover-bird/plover-bird.js` (locked 2026-12-08).

## Context

`ui/components/Buddy.tsx` draws an SVG egg buddy with CSS animations per `BuddyAnimationState`. The owner has locked a new bird.
- It is a raymarched WebGL fragment shader with flat toon bands and an inked outline.
- It has moods `idle | focus | done | peek` and a tap squash (`__poke`).
- `Buddy` is used in:
  - `Panel.tsx`: large when idle, small in the timer card, small in the Tasks empty state
  - `BlockingView.tsx`
  - the content-script mini player face (`entrypoints/content/BuddyView.tsx`, clipped circle 28–44 px)
  - `blocked/main.tsx`
  - the welcome pages

## Files

### 1. `extension/src/ui/bird/params.ts` (new)
- `BIRD_PARAMS`: a frozen object with every locked default from `PLOVER_SCHEMA` and `PLOVER_COLORS` (key → number or hex string). Copy the numbers exactly.
- Leave out the "old v8 wing" groups only if the shader no longer reads them. It is simpler to keep them all.
- Export `type BirdParams = typeof BIRD_PARAMS`.
- Export `birdGeometry(P)`, which is `ploverDerived`: feetY, bodyBottom, bodyCY, headY, legTop.

### 2. `extension/src/ui/bird/motion.ts` (new, pure, TDD)
- `type BirdMood = "idle" | "focus" | "done" | "peek"`.
- `moodFor(state: BuddyAnimationState): BirdMood`:
  - idle, working, break, nudging → `idle`
  - focus → `focus`
  - celebrating → `done`
  - The peek mood is chosen by the placement, not by state.
- `birdFrame(P, { mood, ts, sinceSquash, framing })` returns plain numbers for every per-frame uniform. These are the maths in `frame()` of plover-bird.js:
  - yaw, BOB, LEAN, HO (vec3), BLINK, HAPPY, SQ, VIEWX, frameY, pitch, pivot
  - `framing`: `"full"` (spec frame) or `"face"`. Face uses the peek head anchor (`frameY + headY - 0.5`) and a zoom of about `P.zoom * 0.42`, so the head fills a small circle in the mini player.
- Tests in `extension/tests/ui/bird/motion.test.ts`:
  - mood mapping
  - a blink occurs at the end of each `blinkEvery` period
  - `done` bobs (BOB > 0 at some ts) while `idle` never does
  - squash: SQ differs from 1 right after a poke and returns within 1.6 s
  - focus calms breathing (amplitude 0.6×)
  - the face framing raises frameY by `headY - 0.5`
  - Add `tests/ui/**` to nothing; vitest already includes `tests/**/*.test.ts`.

### 3. `extension/src/ui/bird/renderer.ts` (new)
- `startBird(canvas, opts: { mood: () => BirdMood; framing: "full" | "face"; ink?: string; still?: boolean }): { stop(): void; poke(): void }`.
- Port the shader string **verbatim** from `startBird2`, the uniform setup and the rAF loop, but take per-frame values from `birdFrame` and constants from `BIRD_PARAMS`.
- Leave out the following: `window.PLOVER`, `localStorage`, `BroadcastChannel`, the tweak panel, drag-to-rotate and `__ploverSet`.
- Keep the pixel budget, supersampling and 30 fps step logic.
- `still` defaults to `prefers-reduced-motion: reduce`. When it is set, draw one frame and stop, but redraw when the mood changes. Simplest: `stop()` and `start` again from the component on a mood change.
- If `getContext("webgl")` returns null, return a no-op handle.
- Default ink is `#6B5545`, the v8 ink. The art is the same in both themes.

### 4. `extension/src/ui/components/Buddy.tsx` + `Buddy.css` (rewrite)
- Props: `state`, `onClick?`, and new `placement?: "stand" | "peek" | "face"` (default `stand`).
- Render `<div class="plover-buddy plover-buddy--{state}" role="img" aria-label title onClick>` containing a `<canvas aria-hidden>` that fills it.
- `useEffect`: start the renderer once and stop it on unmount. Keep the mood in a ref so state changes don't restart it.
- Map placement to framing and mood: `peek` uses mood `peek` with framing `full`; `face` uses framing `face`.
- `onClick` also calls `poke()`. The tap squash stays local to the canvas.
- Keep the `LABEL` map.
- Delete the SVG and all its CSS. The new CSS:
  - `.plover-buddy { width: var(--plover-buddy-w, 64px); height: var(--plover-buddy-h, 83px); cursor: grab; touch-action: none }` and `canvas { display:block; width:100%; height:100% }`
  - The aspect ratio becomes **150 / 195** (spec canvas). Replace every `aspect-ratio: 256 / 280` in `Panel.css`, `content/buddy.css`, `welcome.css` and `blocked.css` with `150 / 195`, and adjust `--plover-buddy-h` (blocked: 128 → 166).

### 5. Peek over the timer card (`Panel.tsx`, `TimerControls.tsx`, `Panel.css`)
- Running Now view: replace the small corner buddy with the peek bird.
  - `Panel.tsx` passes `buddy={<div className="plover-buddy-peek"><Buddy state={buddy} placement="peek" /></div>}`.
  - `TimerControls` renders `{buddy}` as a sibling **before** the timer card inside a new `.plover-timer-wrap` (position: relative). It does not render it inside the card.
- `.plover-buddy-peek`:
  - position absolute, right 28 px, top −40 px, z-index 0, pointer-events none on the wrapper
  - The card is `position: relative; z-index: 1` and covers the body, so only the head and shoulders show above the card's top edge. This matches `docs/design/v8-sand-wall-floor/now-running.png`.
  - The canvas is 150 × 195 in the popup and 110 × 143 in the in-page panel (`.plover-surface-buddy`).
- Make room above the card: `.plover-timer-wrap { margin-top: 44px }` in the popup and 32 px in the panel, so the head sits on the wall/floor edge (floor y = 62, already set).
- The check-in-first ordering (task card above timer) stays. The peek then sits between the two cards, which is fine.
- Remove `.plover-timer > .plover-buddy-small` rules.

### 6. Mini player face (`content/BuddyView.tsx`, `content/buddy.css`)
- `<Buddy state={snap.buddyState} placement="face" />`.
- In `.plover-player-face .plover-buddy`, make the canvas square (`aspect-ratio: 1`) and fill the clip circle: width 44 px running, 34 px idle, margin-top 0.

### 7. Docs (orchestrator does these)
- `docs/DESIGN.md`:
  - §5.1 buddy art rules: the locked bird, WebGL, moods, placement.
  - §4.1: the face uses the face framing.
  - §4.14: Now running shows the bird peeking over the timer card.
  - §9.17: remove the "buddy renderer" and "peek" follow-ups; dark theme stays.
  - §11 history line.
- `docs/design/v8-sand-wall-floor/README.md`: mark the bird and peek as done.

## Verification
- `pnpm typecheck && pnpm lint && pnpm test`
- `pnpm build`
- Screenshot the popup (idle, running) and a page with the mini player from the built extension with Playwright. Check that the bird draws: headless Chromium has SwiftShader WebGL.
