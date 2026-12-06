# Plan: roll out Mochi as Plover's buddy

Status: **draft for the owner's review** (2026-12-06). Nothing here is built yet.

## Context

The owner chose **Mochi** as Plover's character (`design/mochi-bird-exploration/HANDOFF.md`, "Decision"):
- H8 Baby head, T2 eyes, V4 Brush line, soft brown line `#6B5A3E`;
- six moods in loose, uneven poses;
- W1 Mitten wings for nudging and celebrating.

The drawing code is `design/mochi-bird-exploration/src/pose.cjs`.

Mochi replaces two earlier birds:
- the extension's egg bird (`extension/src/ui/components/Buddy.tsx`, `docs/DESIGN.md` §1.3 and §5.1);
- the "round corner sitter" on the website.

It does not automatically replace the logo, the brand colours or the UI. This plan first settles those five topics,
then brings Mochi into the extension as a stack of small PRs.

What is already locked (`design/HANDOFF.md`, `design/system/SPEC.proposed.md`, `extension/src/ui/tokens.css`):
- **Colours:** sage, cream, ink and sand, with no pure white or black. Amber is used on the beak only.
- **Type:** a lowercase Nunito 700 wordmark, and Lexend for all other text.
- **UI:** compact ink buttons, with sage for large brand actions; 8 / 14 / 20 px corners.
- **Voice:** the "quiet company" brand with a calm-coach voice.

## The five topics

Each topic has: what exists, what Mochi changes, the options, a suggestion, and a question for the owner.

### 1. Logo

**Decided 2026-12-06:** Mochi peeks from the corner, both eyes open, with the brown brush line (`design/mochi-bird-exploration/renders/logo-chosen.png`). The notes below are the earlier options.

- **Exists:** the "calm side peek" symbol: a cream bird head with a closed ◡ eye and a left-pointing beak, peeking from the bottom-right of a sage rounded square. It sits beside a Nunito 700 "plover" wordmark (`design/logo-concepts/final/`, `wordmark-draft/`). The 16 px favicon was never finished.
- **What Mochi changes:** the logo bird is no longer the product's bird. Mochi faces forward, has two open eyes, a sand cap, a brown line and cheeks.
- **Options:**
  - **L1, Mochi peeks:** keep the peek idea and the sage square, but the peeking head is Mochi (sand cap, two dark eyes, amber beak). This keeps the brand idea, "a small bird at the edge of your screen", with the new character.
  - **L2, Mochi face:** Mochi's front face fills the sage square, like an app icon. This is the clearest at small sizes.
  - **L3, Mochi standing:** the full Mochi stands beside the wordmark, with no square. It is friendly, but weak at small sizes.
- **Suggestion:** L1 for the logo and L2 for the 16–32 px favicon and the toolbar icon. They are the same bird, so the two sizes stay consistent.
- **Also decide:** whether the logo keeps Mochi's brown line or uses no line at all, like the current symbol. Suggestion: no line in the logo (flat shapes stay clean when small), and the brown line in the character.

### 2. Website redesign

- **Exists:** `tryplover/plover-website`, a separate repo this session can attach. It has a full motion rig for the round corner sitter (`buddyMotion.js`: squash and stretch, hops, waves, one scene per section), the peek motif and "Join the waitlist" (the waitlist was dropped on 2026-11-05).
- **What Mochi changes:** the site's bird art, and its screenshots of the extension.
- **Options:**
  - **W1, swap only:** replace the site's bird SVG with Mochi's parts and keep the existing motion rig and layout. This is the smallest change.
  - **W2, refresh:** swap the bird, and redo the hero, the screenshots and the copy around Mochi's moods (for example, a section that shows the six moods).
  - **W3, full redesign:** new layout and pages.
- **Suggestion:** W2, after the extension ships Mochi, so the screenshots are real. The motion rig is good. Mochi's parts (body, wings, head, eyes and feet as separate groups) map onto it.
- **Question:** what is wrong with the site today, beyond the bird? Is it the layout, the message, or the sign-up flow? This decides W2 or W3.

### 3. Design system

- **Exists:** tokens in `extension/src/ui/tokens.css`, components in `ui/base.css`, the spec in `design/system/SPEC.proposed.md`, and the Figma file "Plover — Design Package". `docs/DESIGN.md` §5.1 still describes the egg bird.
- **What Mochi changes:**
  - **New illustration colours.** Mochi uses a soft brown line `#6B5A3E` and a cheek pink `#EBC7B4`, which are not brand colours. Suggestion: add them as **illustration-only** tokens, with the same rule as amber: never in UI, text or graphics.
  - **Mood colours for the mini player.** The pill uses a tinted disc and a badge for each mood. These need tokens for light and dark, so the extension and the website use the same values.
  - **Character rules in `DESIGN.md` §5.1.** Replace the egg-bird rules with Mochi's:
    - plain dark eyes, no shine;
    - darker wings with a full outline;
    - an uneven line width;
    - loose, uneven poses;
    - W1 Mitten for raised wings;
    - a thin cream edge on dark backgrounds.
  - **Figma:** update the Buddy page in the Design Package to Mochi (the Figma connector is available).
- **Suggestion:** a small design-system PR first, with the tokens and the §5.1 rules, so the rest of the work builds on it.

### 4. Buttons and UI

- **Exists:** compact ink and cream buttons, sage for large brand actions, outline secondary buttons, and 44 px controls. §5.2 holds the clarity rules from real UI reviews.
- **What Mochi changes:** probably little. The mockups (`renders/style-base.png`) show Mochi sitting well on the current UI in light and dark. One thing to check: the ink-green UI next to the brown-lined bird.
- **Options:**
  - **U1, keep the UI as it is:** Mochi brings the warmth, and the UI stays calm.
  - **U2, small hand-drawn accents:** one or two places only, for example a brush-style progress ring on the timer or a brush underline on the active tab. They echo Mochi's line, but stay rare.
  - **U3, restyle the buttons to match Mochi:** rounder, with brown outlines. Not suggested, because it breaks the contrast rules and §5.2.
- **Suggestion:** U1 now, and maybe try U2 later on the timer ring only. The mini player is the one UI piece that changes for sure: the new face disc, mood tint and badge (`renders/mochi-pill.png`).

### 5. Text

- **Exists:** the calm-coach voice ("One step at a time.", "Still on it?"), Lexend, and §5.2 "copy earns its place". The buddy's labels say "Plover is resting", "Plover is focusing" and so on.
- **What Mochi changes:**
  - **The name.** Is the character called "Mochi" in the product, or is it still "Plover"? Today the bird and the product share one name. Options:
    - **T1:** the bird stays "Plover". No text changes.
    - **T2:** the bird is "Mochi", and the product is Plover ("Mochi is resting").
    - **T3:** "Mochi" is only the internal design name.
  - **Mood lines:** the nudge text can match the wave ("Still on it?" with the mitten wave). The celebration line can be short ("Done!").
  - **Store listing and website copy** describe the bird. They change when the art ships.
- **Suggestion:** T3 for now. Keep "Plover" in the product, because the name is the brand and the store title. Decide T2 later, if users start to call the bird "Mochi".

## Bringing Mochi into the extension (stacked PRs)

Each PR stays green on its own (`pnpm typecheck && pnpm lint && pnpm test`) and updates `docs/DESIGN.md` where it changes the design.

1. **Design doc and tokens.**
   - Rewrite `DESIGN.md` §1.3 ("Current art") and §5.1 (buddy art rules) for Mochi.
   - Add the illustration-only colours and the pill mood tokens to `ui/tokens.css`.
   - Does not touch any code paths.
2. **Bake the art.**
   - Add a build script that runs `pose.cjs` and writes one static SVG per mood, in light and dark, plus the pill face per mood. The output goes to `extension/src/ui/art/mochi/` as plain SVG files, or as a TypeScript module of strings.
   - The extension never runs the generator.
   - Each SVG keeps its parts as separate groups (`.wing-l`, `.head`, `.eyes`…) for CSS animation, and every id is made unique per instance (`useId`).
   - A unit test checks that all six moods exist and that ids are unique.
3. **Swap `Buddy.tsx`** in the popup, panel, blocked page and welcome page.
   - Add CSS motion from the animation draft (`renders/mochi-wings-anim.mp4`) and the website rig's principles: idle breathing and a blink, the mitten wave, the celebration hop.
   - No motion when `prefers-reduced-motion` is set.
   - Add the thin cream edge in dark mode.
4. **Mini player.**
   - Add the new face disc, mood tint and badge in `entrypoints/content/BuddyView.tsx`.
   - The content script stays draw-only (§2.3), and nothing new crosses the state port.
   - Update §4.1.
5. **Icons.** Hand-tune the 16 px PNG and draw 32, 48 and 128 px from the chosen logo (topic 1). Replace `extension/public/icon/*`.
6. **Store listing.** New screenshots and copy (`docs/launch/store-listing.md`).

Default implementation agents to Haiku. Use Sonnet or Opus for PR 2 (baking with unique ids) and PR 3 (motion).

**Verify each PR:**
- `pnpm typecheck && pnpm lint && pnpm test`;
- for PRs 3 and 4, e2e screenshots in light and dark (the `ui-mocks/` harness shows how), plus a reduced-motion check.

**Order across tracks:**
1. Design system and logo first: decisions, then PR 1.
2. Then the extension: PRs 2 to 6.
3. Then the website (W2), using real extension screenshots.

## Questions for the owner

1. Logo: **answered**, see topic 1.
2. Website: what needs to change beyond the bird? W1, W2 or W3?
3. Design system: add brown and pink as illustration-only colours? Yes or no.
4. Buttons and UI: U1 (keep) or U2 (small hand-drawn accents)?
5. Text: is the bird called "Plover" or "Mochi" in the product (T1, T2, T3)?
