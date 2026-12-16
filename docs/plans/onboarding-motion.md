# Onboarding step motion: Sliding track

Goal: replace the welcome page's step-change bounce with the "Sliding track"
motion the owner picked in the motion demo (`docs/handoff/artifacts/motion.html`
on branch `claude/intelligent-volta-fgxqcu`, variant `slide`). Stacked on #756
(`claude/onboarding-revamp`). Only motion changes. No copy, layout or flow
change.

## Target behaviour

| Event | Motion |
| --- | --- |
| Next | The old and new step sit side by side in a track; the track slides left one card width (`translateX(0)` to `-100%`), 300 ms, `cubic-bezier(0.23, 1, 0.32, 1)`. The card height animates from old to new height in the same 300 ms and easing. The card itself does not move. |
| Back | Same, mirrored: new step on the left, track slides from `-100%` to `0`. |
| Progress bar | The new segment's fill grows `scaleX(0)` to `1`, 280 ms, same easing. No `welcome-seg-pop` scaleY bounce. |
| Bird | No hop on a step change. It hops and celebrates only on a real success (existing `celebrate()` calls: sign-in, site access, first site, pin). |
| Reduced motion | No slide, no height animation. Old step fades out 60 ms, new step fades in 120 ms. |
| Focus | After the change, focus moves to the new step's heading (`tabIndex=-1`, `preventScroll`), as today if it does that; add it if it does not. |
| Rapid clicks | A Next/Back during a running slide is ignored until it ends. |

## Data shape

`main.tsx` keeps `step` and `direction`. Add a ref that holds the outgoing step
as a static DOM snapshot: in `next()`/`back()`, before `setStep`, clone the
current `.welcome-step` node (`cloneNode(true)`), mark it `inert` and
`aria-hidden="true"`. In a `useLayoutEffect` on `step`, if a snapshot exists and
motion is allowed: insert the snapshot before the new step (Next) or after it
(Back), animate the track, then remove the snapshot on `finished`.
Never render two live React steps. Fold the existing height `useLayoutEffect`
into this for step changes (it still runs for in-step height changes such as the
blocklist count or signed-in state).

## Files

- `extension/src/entrypoints/welcome/main.tsx`: snapshot ref, track wrapper
  around `.welcome-step`, slide/height/fade in one layout effect, remove the
  per-step bird hop effect, busy guard.
- `extension/src/entrypoints/welcome/welcome.css`: `.welcome-track`
  (`display:flex; align-items:flex-start`), `.welcome-step { flex: 0 0 100% }`,
  card `overflow: hidden`; delete `welcome-in-forward`, `welcome-in-back`, the
  nth-child stagger rules, `welcome-seg-pop`; set the fill animation to 280 ms
  with the new easing; keep the reduced-motion block correct.
- `extension/tests/e2e/welcome.spec.ts`: keep it green; the Next/Back walk must
  still find the new step's controls (the snapshot is `inert`, so role queries
  skip it, but check strict-mode locators that may now match twice during the
  300 ms).
- `docs/DESIGN.md` §4.12: one sentence on the step motion and reduced motion.
  §5.2 only if a general rule falls out (for example "motion shows direction
  once; success alone gets a flourish").

## Verify

- `pnpm typecheck && pnpm lint && pnpm test`, `pnpm build`, the welcome e2e
  spec and the full e2e suite once.
- A frame strip: Playwright screenshots of the card at 0, 100, 200, 300 ms of a
  Next and of a Back (use `page.clock` or `document.getAnimations()` with
  `pause()` and `currentTime`), light theme, @2x, plus one reduced-motion strip.
  Save under `/tmp/claude-0/s/480143013156/scratchpad/motion-pr/`.
- No console errors during the walk.

Delete this plan in the PR that finishes it.
