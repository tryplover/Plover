# Store image sources

These render the icon and the store images. They expect, in one folder: the bird script from the design handoff (`plover-bird.js`), the fonts, and fresh 2x screenshots of the popup and full pages (`e2e` captures).

1. `node render.js '[["b-thick.png",{}]]'` with `LINE=1.8` renders the bird at 900 px with a thicker outline (needs `bird.html`).
2. `python3 final_icon.py` writes `plover-icon-1024.png` and `icon-{16,32,48,128}.png`.
3. `node store.js` writes the five 1280×800 screenshots and the two promo tiles from `store.html`.
