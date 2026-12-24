# Store image sources

These render the icon and the store images. They expect, in one folder: the bird script from the design handoff (`plover-bird.js`), the fonts, and fresh 2x screenshots of the popup and full pages (`e2e` captures).

1. `node render.js '[["b-thick.png",{}]]'` with `LINE=1.8` renders the bird at 900 px with a thicker outline (needs `bird.html`).
2. `python3 final_icon.py` writes `plover-icon-1024.png` and `icon-{16,32,48,128}.png`.
3. `python3 sandy_frame.py <repo>/extension/public/sandy/swoop.webp 113 bird-fly.png` takes the flying bird on the small promo tile from the in-app animation.
4. `node store.js` writes the five 1280×800 screenshots and the two promo tiles from `store.html`.

## Extension icon (face)

`face-icon/` holds the toolbar icon: a flat, front-on Plover face with the hairline traced from the 3D bird. `settings.json` is the locked-in design, `plover-face.svg` the 1024 px vector and `export.cjs` the renderer (run line at its top). Its 16, 32, 48 and 128 px output is `extension/public/icon/`; it also writes the padded `store-icon-128.png` and the 1024 px logo for `docs/launch/store-assets/`. Step 2 above (`final_icon.py`) is the previous icon and is no longer used.
