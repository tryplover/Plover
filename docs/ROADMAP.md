# Plover status and roadmap

The one place for **what is in flight, what is next, and what the owner must
decide**. How Plover works is in [DESIGN.md](DESIGN.md); this file does not
repeat it. Update this file when a PR merges or a decision is made. Do not
start a new catch-up or triage file: edit this one.

Last updated: 2026-12-16. Replaces `docs/CATCH-UP.md`,
`docs/plans/paywall-payments.md`, `docs/plans/plover-ui-and-insights.md` and
`reports/pr-triage-and-roadmap-2026-12-16.md` (all from 2026-12-15/16; read
them in git history for the full investigation notes).

## 1. Decisions made

| Item | Decision (date) |
| --- | --- |
| Price | $1.99 USD / month, $14.99 USD / year. No lifetime plan. (2026-12-15) |
| Free | Pomodoro, focus mode, buddy, Calendar, History, export, up to 3 blocked sites, 15 or 25 min work blocks, last 7 days of Insights |
| Pro | Unlimited blocked sites, any work-block length (5–90 min), stopwatch, full Insights history |
| Trial | 7 days of Pro from sign-up (`auth user.created_at`), no card. Built in the extension (#751), no database change. |
| Stopwatch | #739 + #740 (pause, task time, History); #737 closed. The selector reads Timer / Stopwatch. Port #737's worker Pro check and long-run tests after #726 lands. (2026-12-16) |
| Presets (#741) | Pro, like custom work-block lengths. (2026-12-16) |
| #746 | Split: popup refinements go to main in their own PR; Insights stays on the paywall stack. (2026-12-16) |
| Plan source of truth | `public.profiles.plan` (`'free' \| 'paid'`), written only by the Stripe webhook in plover-website. The worker caches it in `local.plan` and enforces limits; the UI only explains them. |

The design for this goes into DESIGN.md §4.16 when #726 merges (it is on the
branch already). Insights access rules are in §4 below.

## 2. Open PRs

```mermaid
flowchart LR
  main --> P749["#749 e2e race fix (green)"]
  main --> P750["#750 bird shader stall"]
  main --> P726["#726 plan model"] --> P727["#727 enforce limits"] --> P731["#731 upsell UI"]
  P731 --> P751["#751 7-day trial"]
  P731 --> P746["#746 popup + Insights"]
  main --> P739["#739 stopwatch"] --> P740["#740 task time"] --> P741["#741 presets"] --> P742["#742 test builds"] --> P743["#743 design pass"]
```

Known conflicts: #743 × #746 and
#731 × #743 in `extension/src/entrypoints/options/main.tsx`.

Website: plover-website #191 (Stripe server hardening, new pricing page).

## 3. Roadmap, in order

1. **Merge #749.** CI green, merge state clean.
2. **Merge #750, then ship patch v0.3.2** (13 fixes merged 2026-12-16 + #750).
   A store user on v0.3.1 saw all of Chrome freeze when the bird first drew.
   #750 falls back to a still image, stops the 30 fps loop on web pages and
   cuts shader steps. Check on a real Windows machine after release; headless
   SwiftShader cannot reproduce it. If a freeze remains: pre-render the bird
   to image sheets at build time (needs the bird designer's agreement).
3. **Paywall stack #726 → #727 → #731 → #751.** Merge bottom-up with the async
   merge endpoint (`plover-git-safety` skill). Manual checks before merge:
   paid profile row, offline grace, account switch, downgrade with more than
   3 sites, upgrade while the popup is open.
4. **Stripe and website (owner, outside this repo).**
   1. Test mode: create product "Plover Pro" with the two prices (or give the
      restricted key Products/Prices Write).
   2. Set `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_ANNUAL` on Render and
      `VITE_STRIPE_PRICE_MONTHLY` / `VITE_STRIPE_PRICE_ANNUAL` on Cloudflare.
   3. Merge plover-website #191.
   4. End-to-end in test mode: new account shows trial; card 4242… sets
      `paid`; **Refresh** in Settings > Plan shows Pro; cancel returns Free;
      an account older than 7 days is Free.
   5. Live mode: live product, prices, webhook (`checkout.session.completed`,
      `customer.subscription.updated`, `customer.subscription.deleted`), keys;
      then `PRICING_ENABLED = true`.
5. **Finish #746 (popup + Insights)**, see §4.
6. **Stopwatch #739 → #743.** Selector label renamed to Timer / Stopwatch.
   After the paywall lands, add the worker Pro check and #737's long-run tests. Update #742's "Just start" assertion for the
   "Start 25 min" label from #746.
7. **Release gate for Pro:** full CI and Playwright on the combined branch;
   manual popup, Settings and History check in light and dark; real Google
   sign-in and Calendar consent with the production OAuth client. Then release
   (`plover-release` skill).

## 4. #746 popup + Insights: what is left

Insights access (worker applies the limit before it calculates):

| Feature | Free | Pro and trial |
| --- | --- | --- |
| Calendar | Today and the 6 days before | All history in 28-day periods |
| Totals, average, top tasks | Last 7 days | Selected period |
| Streak | Up to 7 days | Across periods |
| Weekly comparison | Hidden | 4 full Monday–Sunday weeks |

To do:

- [ ] Split: popup refinements (Start label, Resume, dividers, thin
      scrollbar) to their own PR on main; Insights stays on the paywall stack.
- [ ] Remove its `padding-block: var(--space-2)` on the running task card (the
      #747 edge test fails on it).
- [ ] Top tasks: group by title, not task ID (same title shows twice).
- [ ] Running view: give the step list its height back (move **Mark task
      done** into the timer card, or show "+N more steps").
- [ ] Step editor at 380 × 600: the Focus mode card bottom is cut off. Add a
      popup layout test.
- [ ] Stats: make day and week navigation distinct (mouse, keyboard, screen
      reader labels).
- [ ] Insights: give total focus time more weight than the two side figures.
- [ ] Replace the `WXT_PRO_PREVIEW` flag with the #726 plan; then delete the
      flag, its CI step and its DESIGN.md note.
- [ ] Move its new §5.2 bullet into the bullet list.
- [ ] Test trial start, expiry, upgrade and downgrade with an older period open.

## 5. Owner decisions needed

1. **Stripe test prices:** owner tests on 2026-12-17 (§3 step 4).
2. **Issues waiting on a yes/no (later, not for 0.4.0):** #617 blocked-site attempts in History, #618
   buddy bond, #623 new-tab companion. (#646 shorter onboarding: three-step welcome
   built in the onboarding-revamp PR; the step motion follows.)
3. **Store icon:** upload `docs/launch/store-assets/store-icon-128.png` by hand
   in the Web Store dashboard (the toolbar icon is already merged).
4. **From the 2026-12-19 code audit** (the audit notes are in git history under
   `docs/plans/code-audit/`):
   - Start a new task with one command, and send settings writes through the
     worker? Both add a command and change DESIGN §2.3.
   - Reorder timer, focus and blocking writes so a crash mid-command converges
     on retry? Worth its own stack with an adversarial review.
   - Sign-out leaves `calendarConnected`, cached event titles and the Google
     token. Clear them on sign-out?
   - `calendar/free-window.ts` is unused: wire "You're free until" into the
     panel, or delete it and fix DESIGN?

## 6. Known issues

- **Dark mode:** 3 px cream outlines are the brightest thing on dark screens;
  History short-break bars use a raw `#e3b55b` (not a token, 1.7:1 on the
  light card); primary buttons are 1.8:1 on the dark card.
- **Rare e2e flakes** (about 2 in 60 runs each):
  `blocked.spec.ts › Back to work skips the site…` and
  `buddy-keyboard.spec.ts › Tab reaches it…`. Needs the CI screenshots.
- **Client feedback:** #568 (Skip starts a break with no notice; Stop and Save
  for later do the same thing), #586 (Settings steppers are plain text boxes).
- **Trial edge:** a trial can run up to 6 h past its end (6 h plan refresh).
  Users created more than 7 days before release get no trial.
- **Website copy:** the FAQ still says "AI only suggests steps…" (AI removed
  2026-12-09); the `PlanPreview` placeholder says "work blocks up to 15
  minutes".
- **Sign-up email did not arrive** (owner, 2026-12-16): creating an account in
  the extension sent no confirmation email. Likely cause: the project uses
  Supabase's built-in email sender, which only delivers to the project team's
  addresses and allows a few emails an hour. If so, open sign-up with email and
  password is broken for real users. Check Supabase → Authentication → Emails
  (SMTP settings) in Plover Labs and set up a custom SMTP provider before launch.
- **Password reset, website side pending:** the extension side is done on branch
  `claude/zen-tesla-bh1wx3` ("Forgot password?" in the sign-in box). It still
  needs the `/reset-password` page on plover-website and
  `https://tryplover.com/reset-password` in Supabase → Authentication → URL
  configuration → Redirect URLs. Design: DESIGN.md §4.9, §9.19.
- **Store screenshot:** regenerate `docs/launch/store-assets/screenshot-2-steps.png`
  from `source/store.html`; it still shows the AI-era caption and button.
- **Privacy notice:** check the published notice covers usage reporting
  (#730) before public claims.
- **Dependabot:** #744 and #745 were closed unmerged (dev tools only). Check
  the next weekly run opens fresh PRs that pass.

## 7. Later

- Planned features with an issue: #622 (finish "Just 5 min" buttons), #621
  (weekly goal, recap, wrap-up), #619 (store listing presence).
- From #735 (closed 2026-12-16): split `Panel.tsx` by view; merge `base.css` and `Panel.css`;
  separate timer transitions from alarm and storage effects.
- Pricing: student discount, free blocklist 3 → 5 if users complain, lifetime
  plan.
- Before stopwatch time goes into Insights: agree how pauses and sessions
  across midnight count.
