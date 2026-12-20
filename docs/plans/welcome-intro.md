# Plan: a "Hi, I'm Plover" intro on the welcome page, with Sandy

## Context (owner feedback, 2026-12-20)

The owner installed a fresh build, created an account, confirmed the email,
and landed straight on "What pulls you off track?" (the blocking step). Nothing
said who Plover is or what it does. They want an intro first, along the lines
of "Hi, I'm Plover, a bird who helps you focus", plus what Plover does. They
also noticed the bird on the welcome pages loads in slowly. That bird is the
WebGL renderer (`ui/components/Buddy.tsx`, `ui/bird/*`). They want the bundled
Sandy animations used there instead. Those are the WebPs in
`extension/public/sandy/` (idle, peek, swoop, sneeze, rest), which the in-page
panel already uses through `ui/components/PanelBird.tsx`.

Read first: `CLAUDE.md`, `docs/code-style.md`, `docs/engineering-principles.md`,
and `docs/DESIGN.md` §4.12 (Welcome page), §4.14 (the Sandy paragraph), §5.1
and §5.2.

## Changes

1. **New first step, "Meet Plover",** before Account. It is shown to everyone
   who opens the welcome page, signed in or not. Keep the copy short, in Plover's
   first-person voice (§1.3), and true to what ships:
   - Heading: "Hi, I'm Plover."
   - Two or three short lines covering: I sit on your pages and keep you company
     while you work; I run a focus timer, block the sites that pull you away and
     can show your calendar; your tasks stay on this device.
   - Don't mention AI. Plover doesn't write steps for the user.
   - One button: **Get started**.

   The progress bar goes from 3 to 4 segments. Back works from Account to the
   intro.

2. **Sign-in no longer skips past the intro.** Today Account auto-advances 600 ms
   after sign-in, but only if the user reached that step signed out. Find out why
   the owner, after confirming their email in another tab, never saw the Account
   step's signed-in state either. A likely cause is that the page reloads, or
   reopens signed in, and jumps ahead. Make the order intro → account → block →
   pin hold in every path: fresh install, email confirmation in another tab, a
   reload mid-flow, and an already-signed-in user (who still sees the intro, then
   "You're signed in." and **Continue**). If a test can reproduce the skip, write
   it first.

3. **Sandy on the welcome page.** Replace the WebGL buddy above the card with
   Sandy:
   - The intro step plays **Peek** once, then idles.
   - The celebrations (signed in, first site added, access granted, pinned) play
     **Swoop** or **Sneeze** once, then idle.
   - Reduced motion shows `rest.webp`.
   - Reuse or generalise `PanelBird` rather than copying it. If its reaction and
     reveal logic is panel-specific, split out a small shared Sandy component that
     takes which reaction to play.
   - The Pin step's animation of the buddy flying into the puzzle piece uses the
     WebGL buddy. Keep it as is unless swapping is trivial, and say in your report
     which you did.

4. **Copy from issue #804:** the signed-in Account step says "You're signed in."
   (not "You're all set up"), and its button leads to "Choose distractions".

5. **Docs:** update `docs/DESIGN.md` §4.12 (four steps, the intro copy, Sandy,
   the ordering rule), add a §11 history line, and add to §5.2 the general rule
   that onboarding introduces the product before asking for setup.

## Verification

- From the repo root: `pnpm typecheck && pnpm lint && pnpm test`, then
  `node scripts/check-code-rules.mjs`.
- `pnpm build && pnpm e2e`: `welcome.spec.ts` updated for four steps, plus a test
  for the email-confirmation / reload path.
- Screenshots at deviceScaleFactor 1 of each step, light and dark, in
  `/tmp/claude-0/s/105085388879/scratchpad/welcome/`. Look at each one.
- Measure time-to-first-bird-paint on the welcome page before and after, with
  `performance.now()` or a Playwright timing, and report both numbers.
- Delete this plan file in the last commit.
