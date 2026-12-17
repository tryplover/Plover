# Welcome onboarding: step transition research

Scope: `extension/src/entrypoints/welcome/{main.tsx,welcome.css}`. No code changed.

## 1. What animates today (on every step change)

All of these start at the same moment when `step` changes:

| Part | Mechanism | Values |
|---|---|---|
| Step content | `<div key={step}>` remounts. Each direct child runs `welcome-in-forward` (`welcome-in-back` on Back) | opacity 0 -> 1 and `translate(+/-16px, 8px)` (diagonal), 0.3s, `cubic-bezier(0.2,0.8,0.2,1)`, `backwards`. Stagger 45/90/135/180 ms per child. |
| Old content | Nothing. It unmounts at once (no exit animation) | hard cut, then new content slides in |
| Card height | `useLayoutEffect` + WAAPI `el.animate` height from -> to | 320 ms, same ease. Card has `overflow:hidden`, so content slides while it clips. |
| Bird | WAAPI squash-and-stretch hop on every step | 520 ms `ease-out`, translateY -16px, scale 1.06/0.9 -> 0.96/1.05 -> 1.05/0.93 |
| Bird (celebrate) | Step 0 and sign-in/site-access/calendar success remount `<Buddy key={party}>` with `celebrating` for 1.8 s | state change |
| Progress | Active segment: `welcome-seg-pop` scaleY 1.6 (0.42 s, delay 0.2 s) and fill scaleX 0 -> 1 (0.5 s, same ease). Active segment gets a new `key`, so it remounts. | |
| Misc | `.welcome-row` entries repeat the forward slide, 120 ms stagger. `welcome-pop` uses an overshoot spring `cubic-bezier(0.34,1.56,0.64,1)`. | |
| Reduced motion | CSS keyframes off (`animation:none`); the JS hop and height animation check `reducedMotion()` | OK, but the content fallback is a hard cut |

Design doc: DESIGN §5.1 only says "motion respects `prefers-reduced-motion`". It does not define a step-transition rule.

## 2. Best practice (sources)

- **Shared axis / direction of travel.** Material's shared-axis pattern moves outgoing and incoming content along one axis. It reverses on Back, and suits sequential steps. Pair it with a standard (ease-out-ish) curve at about 300 ms. A fade can replace the slide if flashing appears. https://m3.material.io/styles/motion/transitions/transition-patterns ; https://m1.material.io/motion/duration-easing.html ; https://m2.material.io/go/design-easing
- **Duration.** Material example: standard easing + 300 ms is the "functional" feel; emphasized + 650 ms is "stylized". Tune in 25 ms steps. https://material.io/design/motion/customization.html
- **Under 300 ms, ease-out for entering things, never ease-in.** Emil Kowalski: UI animation usually under 300 ms. Strong ease-out such as `cubic-bezier(0.23,1,0.32,1)`. This is a design opinion, not measured. https://emilkowal.ski/ui/great-animations ; https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md
- **Easing values (community token sets, not official).** M3 emphasized-decelerate `cubic-bezier(0.05,0.7,0.1,1)`; accelerate `cubic-bezier(0.3,0,0.8,0.15)`. Search results only; verify at m3.material.io.
- **Wizard UX.** Visa wizard pattern: Next/Back in order, allow editing completed steps. https://design.visa.com/patterns/wizard
- **View Transitions API.** Same-document `document.startViewTransition()`: Chrome 111, Edge 111, Safari 18, Firefox 144 (no types in Firefox). Feature-detect and fall back. https://developer.chrome.com/docs/web-platform/view-transitions/same-document ; https://developer.mozilla.org/en-US/docs/Web/API/Document/startViewTransition . Not confirmed by any source for extension pages; inference: they are ordinary documents, so it should work, but test it.
- **Animating height to `auto`.** `interpolate-size: allow-keywords` (or `calc-size()`), Chrome/Edge 129+. Browsers without it just skip the animation. https://developer.chrome.com/docs/css-ui/animate-to-height-auto ; https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/interpolate-size
- **Not verified in this pass:** Apple HIG, Nielsen Norman, Josh Comeau, Rauno pages were not fetched. Do not attribute claims to them.

## 3. Why the current motion reads as "bounce" and awkward

1. **Too many things move at once.** Content slide, card height, bird hop, progress pop and fill all fire in the same 0-500 ms window. Nothing is the single focal point.
2. **The bird hops on every step**, including plain Next. Squash, stretch and a 16 px jump is "success" language. Using it for navigation makes the page look like it bounces. It is also 520 ms, longer than the content (300 ms), so it is still moving after the content settles.
3. **The diagonal 16 px x / 8 px y slide** on a 480 px-wide card reads as a drift, not an axis move. The y component plus 4-5 staggered children (up to 180 ms late) makes the card feel like it assembles itself. The last child lands at about 480 ms.
4. **No exit.** Old content vanishes instantly, then new content slides in from a distance. Nothing links the two, so it reads as a hard cut followed by a bounce-in.
5. **Height and clipping.** The card height animates (320 ms) while content is mid-slide inside `overflow:hidden`. Tall-to-short steps clip the sliding content, and short-to-tall reveals empty card.
6. **Segment "pop" (scaleY 1.6) with a 0.2 s delay** is a second overshoot gesture on a small element at the top, away from the content.
7. **Overshoot springs** (`welcome-pop` 1.56) are used on small items. Fine there, but it adds to the bouncy vocabulary.
8. **Back reuses the same bird hop and the same stagger**, only mirrored in x. Going back should feel quieter than going forward.

## 4. Recommendation: "quiet card, directional cross-fade, bird only celebrates"

One approach. Card, wall and bird stay still. Only the step content changes.

- **Card:** does not move or scale. Width fixed. Height eases (see below).
- **Exit (new, forward and back):** old content fades to opacity 0 and moves 8 px **opposite** to travel (forward: `-8px`, Back: `+8px`), 120 ms, `cubic-bezier(0.4,0,1,1)` (ease-in is acceptable for exits that leave the screen; it is the only ease-in here).
- **Enter:** new content starts at opacity 0, `translateX(+10px)` (forward) or `-10px` (Back), no y component. Duration **220 ms**, `cubic-bezier(0.23,1,0.32,1)` (strong ease-out), starts when the exit ends (delay 100 ms, a slight overlap).
- **Stagger:** none for plain steps. Animate the whole `.welcome-step` as one block. Keep at most a 30 ms offset heading -> body if the single block feels flat. Drop the 45-180 ms ladder.
- **Height:** 240 ms, `cubic-bezier(0.2,0,0,1)`, starting with the exit so the card has resized by the time content enters. Either keep the existing WAAPI code with the new timing, or use `interpolate-size: allow-keywords` where supported.
- **Progress bar:** keep the fill (scaleX, 300 ms, same strong ease-out). Remove the scaleY 1.6 "pop". The change is small and calm.
- **Bird:** no hop on Next or Back. It keeps its idle motion. It only does the existing `celebrating` state (and optionally the small hop) on real success: sign-in done, site access granted, calendar connected, final pin step. Size of hop: 8 px, 360 ms, no squash on the first pass.
- **Back vs forward:** Back uses 8 px (not 10), 180 ms enter, no bird reaction, no exit slide (fade only). It feels like "undo", smaller and faster. Keep a `data-direction` attribute and mirror x.
- **Reduced motion:** content cross-fades only, 120 ms opacity, no transform. Height changes instantly. No bird hop (already so). Progress fill appears with no transition (already so).
- **Total time to settled:** about 320 ms (100 ms exit + 220 ms enter). Under the 300 ms-ish guidance for the part the user waits for.

Implementation cost, no new dependency (about 1 small PR, CSS-led):
- CSS: replace `welcome-in-forward/back` and the `nth-child` delays with one `@keyframes welcome-step-in` using `--dx` set from `data-direction`. Remove `welcome-seg-pop`.
- TSX: remove or gate the bird hop `useEffect` (`main.tsx` ~108-122) on celebration events; retime the height animation. Exit needs the old node kept for 100-120 ms: either a small `useState` "leaving" step (about 15 lines) or skip the exit and use fade-in-only (cheaper, and acceptable).
- Tests: none needed (UI scaffolding). Update DESIGN §5.2 with the principle ("navigation motion is quiet; celebration motion is reserved for success") per CLAUDE.md.

**View Transitions fit:** workable, not required. `document.startViewTransition(() => flushSync(() => setStep(...)))` with `::view-transition-old/new(root)` or a named `welcome-card` group gives the cross-fade and a morphing card height nearly free. Direction needs a class on `<html>` before the call. Risks: it snapshots the whole page (the WebGL bird canvas freezes during the 300 ms unless the bird gets its own `view-transition-name`), needs the feature-detect fallback, and `flushSync` with React 18/19. Because the bird is WebGL, prefer the CSS approach above and revisit VT later.

## 5. Alternatives

1. **View Transitions API with a named card group.** Least code for the morph and the cross-fade; risk is the frozen WebGL bird snapshot, extension-page behaviour untested, and Firefox lacking transition types.
2. **Sliding track (horizontal carousel, all steps rendered side by side, translateX 320 ms).** Strongest "progress through a sequence" feel; costs layout complexity, tabbing into hidden steps (needs `inert`), and unequal step heights.
3. (Cheapest) **Fade-only, 160 ms, no slide.** Calmest and no exit node needed; loses the sense of direction and Back/forward distinction.
