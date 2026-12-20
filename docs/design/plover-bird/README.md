# Plover bird: locked model and specs

The approved mascot, locked on 2026-12-08. `docs/DESIGN.md` §5.1 summarises the art rules. This folder holds the source.

| File | What it is |
| --- | --- |
| `plover-bird.js` | The locked bird as handed over: `PLOVER_SCHEMA` (every dimension with its locked default), `PLOVER_COLORS`, the WebGL renderer `startBird2(canvas, opts)` and a tweak panel. **Reference only.** |
| `specs.html` | A standalone page with the bird, its moods (Idle, Focus, Done, Peek), front, side and back views, and the spec panel. Open it in a browser. |

The extension's port is `extension/src/ui/visuals/bird/`:
- `params.ts` holds the locked numbers.
- `motion.ts` holds the pure per-frame motion maths and is unit-tested.
- `renderer.ts` holds the shader and the WebGL loop.

The tweak panel, the `localStorage` save, the `BroadcastChannel` sync and drag-to-rotate are design tools and are not shipped.

To change the bird:
1. Tweak it in `specs.html`.
2. Use **Download JSON**.
3. Copy the changed values into `params.ts`.
