# Popup never scrolls

## Context
Chrome caps an action popup at 600 px tall. Measured at 380 px wide (build + Playwright, `document.documentElement.scrollHeight`):
idle Now 671, running Now (6 steps) ~880 (more in a real popup, where the steps cap of `30vh` is 180 px), Blocking (empty) 718, Tasks (4 saved) 742, Tasks (empty) 322.
So the popup scrolls as a whole on most screens and the tabs/controls scroll away. Goal: the popup **never scrolls as a page**.

## Approach
1. **Fixed frame (popup only).** `.plover-surface-popup` gets `height: 600px` (drop `min-height: 100vh`; `vh` inside a popup is circular — the popup sizes to content). `html, body` of the popup: `overflow: hidden` (scope with `body:has(> #root > .plover-surface-popup)` like the existing rule in `Panel.css`). The panel is already a flex column: NavBar stays fixed; `.plover-view` becomes `flex: 1; min-height: 0; display: flex; flex-direction: column` in the popup; every view's content column must pass `min-height: 0` down to the one region that may grow.
2. **Only a list scrolls, inside its card.** One region per view gets `flex: 1 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: none` plus the existing fade masks (`.plover-steps-more-above/below`, see `ActiveSteps.tsx` — reuse that logic or extract it to a small hook in `src/ui/hooks/` if a second list needs it):
   - Now, running: the active step list (`.plover-steps-active`) fills the remaining height in the popup instead of `max-height: 30vh` (keep `30vh` for `.plover-surface-buddy`).
   - Tasks: the saved-task rows inside the "Your tasks" card.
   - Blocking: the user's blocked-site rows (BlockList, popup only; Settings page unchanged).
   The card that holds the list shrinks/grows with the frame; card titles and buttons outside the list stay visible.
3. **Tighten fixed content in the popup** so the default states fit with no list scrolling needed in the common case:
   - Idle Now: big buddy 130 → ~96 px wide; adjust the popup idle `floorY` (`Panel.tsx`, currently 150) so the floor edge still sits just under the bird's feet.
   - Running Now: ring `--ring-size` 188 → ~152 px; check the peek bird and `floorY` 62 still line up.
   - Blocking empty state: smaller (or no) bird illustration in the popup; keep the empty-state text.
   - Do not shrink touch targets below 44 px or text below current sizes.
4. **Toast**: currently `position: sticky` at the bottom of the scrolling page; in the popup make it overlay the bottom of the frame (absolute within `.plover-panel`) so it doesn't add height.
5. **In-page panel (`surface="buddy"`) is unchanged** (it already sizes itself to content and shows no scrollbars).

## Tests
New `extension/tests/e2e/popup-no-scroll.spec.ts` (pattern: `panel-height.spec.ts`, `popup-flow.spec.ts`; fixtures `signIn`, `seed`). Open `popup.html` at viewport 380×600 and for each state assert `document.documentElement.scrollHeight <= 600` and `document.scrollingElement.scrollTop` stays 0 after `mouse.wheel(0, 500)`:
signed out; idle Now (calendar hint showing); running with 8 steps (Pause button `toBeInViewport({ratio:1})`, NOW step visible); Tasks with 8 saved tasks (last task reachable by scrolling the list, the card title still visible); Blocking empty and with 12 sites (Add input and "Block sites now" switch in viewport).
Locally the project's Playwright needs `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. Run `pnpm build` then `pnpm e2e` (all specs, they must still pass) and `pnpm typecheck && pnpm lint && pnpm test`.

## Docs (same PR)
- `docs/DESIGN.md` §4.14 frame bullet: popup is a fixed 600 px frame and never scrolls as a page; only a view's list scrolls, inside its card (hidden scrollbar, fade edges). Update the #606 "Long tasks scroll their steps" bullet (popup: fills remaining height; panel: 30% viewport). Update the ring size (188 → new) and idle/running `floorY` numbers wherever DESIGN.md states them.
- `docs/DESIGN.md` §5.2: add/sharpen a principle — "The popup never scrolls as a whole: the tabs and primary controls stay put; when content can grow (a list), that list scrolls inside its card with faded edges."
- `.claude/skills/plover-ui-styling`: footgun — `vh` in an action popup is circular (popup height follows content, capped at 600 px), so `min-height: 100vh`/`max-height: 30vh` don't bound anything there; give the frame an explicit height.
