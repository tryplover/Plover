# Settings: one page per section

Goal: each Settings section is its own page. Picking "Blocking" shows only the
Blocking card, not a long page that scrolls to it. Owner request, 2026-12-16.

## Data shape

The active section is the URL hash: `type SectionId = (typeof SECTIONS)[number]["id"]`.
`useSection(): SectionId` reads `location.hash`, maps `#blocked-sites` to
`blocking`, falls back to `focus` for an empty or unknown hash, and listens to
`hashchange`. The hash is the single source of truth, so links, reload and the
browser Back button all work with no extra state.

## Behaviour

- All sections stay rendered in `options/main.tsx` in their current order and
  code position. `Section` gets an `active` prop; inactive sections render with
  the `hidden` attribute. This keeps the diff small: four open PR chains
  (#731/#751 paywall, #741/#743 presets) edit this file.
- The nav is visible at every width and marks the current link with
  `aria-current="page"` (moss chip, same tokens as the segmented control's
  selected segment). From 900 px it stays the sticky left list. Below 900 px it
  is a wrapping row of chips above the room ("every destination is visible").
- Links stay `<a href="#id">`. Changing section scrolls the window to the top
  and moves focus to the section title (`tabIndex=-1`, `preventScroll`) only
  when the change came from a nav click or `hashchange`, not on first load.
- `#blocked-sites` still opens Blocking and focuses its input (existing
  behaviour; keep its code path).
- `document.title` becomes `"<Section> · Plover settings"`.
- No new state in the worker, no new commands, no storage.

## Files

- `extension/src/entrypoints/options/main.tsx`: `SECTIONS` `as const`,
  `useSection`, `Section` `active` prop, nav `aria-current`, title/focus effect.
- `extension/src/entrypoints/options/options.css`: show the nav at all widths,
  narrow-layout chip row, current-chip style. Remove the scroll-only rules if
  any.
- `extension/tests/e2e/settings.spec.ts`: tests that touch a control in a
  section now open it first (`goto(options.html#blocking)` or click the nav).
  Add one test: clicking each nav link shows exactly one visible section card
  with that title and sets `aria-current`; reload keeps the section; Back
  returns to the previous one.
- `docs/DESIGN.md` §4.11 (Settings, the paragraph that says "sticky list of
  section links"): describe the per-section pages and the hash. §5.2: add the
  general rule "Navigation goes somewhere: a nav entry shows its destination on
  its own and marks itself current; it never scrolls a long page to a heading".
  §11: one dated line.

## Verify

`pnpm typecheck && pnpm lint && pnpm test`, `pnpm build`, the settings e2e spec
and the full e2e suite once. Screenshots @2x (standalone Playwright script) of
Focus, Blocking and Account at 1280 px wide and Blocking at 600 px wide, light
and dark, plus a before shot of today's page, in
`/tmp/claude-0/s/480143013156/scratchpad/settings-pr/`.

Delete this plan in the PR that finishes it.
