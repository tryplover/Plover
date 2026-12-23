# Plover status and roadmap

The one place for **what is in flight, what is next, and what the owner must
decide**. How Plover works is in [DESIGN.md](DESIGN.md); this file does not
repeat it. Update this file when a PR merges or a decision is made. Do not
start a new catch-up or triage file: edit this one.

Last updated: 2026-12-23.

## 1. Decisions made

| Item | Decision (date) |
| --- | --- |
| Price | $1.99 USD / month, $14.99 USD / year. No lifetime plan. (2026-12-15) |
| Free | Pomodoro, focus mode, buddy, Calendar, History, export, up to 3 blocked sites, 15 or 25 min work blocks, last 7 days of Insights |
| Pro | Unlimited blocked sites, any work-block length (5–90 min), stopwatch, timer presets, full Insights history |
| Trial | 7 days of Pro from sign-up (`auth user.created_at`), no card. Built in the extension (#751), no database change. |
| Stopwatch | Pro (#739, #740). The selector reads Timer / Stopwatch. In every build since the Pro unlock (2026-12-20). |
| Presets (#741) | Pro, like custom work-block lengths. (2026-12-16) |
| Plan source of truth | `public.profiles.plan` (`'free' \| 'paid'`), written only by the Stripe webhook in plover-website. The worker caches it in `local.plan` and enforces limits; the UI only explains them. |

The design is DESIGN.md §4.16 (plans and limits) and §4.13 (Insights access).

## 2. Where things stand

- **Store:** v0.4.0 is live (released 2026-12-21).
- **On main for v0.4.1, not released:** Focus mode is the one blocking switch
  and no longer starts the timer (#812); one small muted Upgrade link and
  one-line notes (#828, #831); full-size panel on short screens (#825, #827);
  Sandy stays one size when idle (#829), shows without WebGL (#822) and bows
  once on the blocked page (#824); fixes to the Insights week (#826), the
  Settings heading (#821) and the Open for a few minutes dialog (#830); faster
  History (#820). Before tagging, save the new description and screenshots 1–4
  from `docs/launch/` as a draft in the store dashboard: the live text says
  Focus mode starts a session.
- **New in v0.4.0:** Free and Pro plans with a 7-day trial (#726, #727,
  #731, #751) and trial messages (#790); Stopwatch, presets and test
  builds (#739–#743); Just 5 min (#766), Skip labels (#765), stepper
  spinbuttons (#767); Settings on one page; Forgot password (#760); the
  in-page panel scales as one block (#791), loads at its last size (#795) and
  shows Sandy, who plays a random reaction each time it opens (#792, #796);
  History cycles end at the long break (#794); the 2026-12-19 code audit and
  cleanup (#768–#789) with lint style rules as errors; the Pro unlock: the
  `WXT_PRO_PREVIEW` flag is gone, every build has the Stopwatch, timer presets
  and the History Insights tab, and the plan gates them (DESIGN §4.16, §4.17).
- **Open PRs:** Dependabot updates (#814–#818). #793 (Liyu)
  is obsolete: main already uses the Linux runner. Website: #193 (`/reset-password`), #191 (Stripe checkout and
  pricing), #171 (pricing copy without AI claims), and older ones.
- **CI** runs again on the self-hosted Linux runner (green on main 2026-12-21).
- **`main` is not protected.** The "disable merge to main" ruleset is active but
  matches no branch. See §5.

## 3. Next steps, in order

1. **Beta test locally (owner).** Build from main and load it unpacked (§4).
2. **Before public sign-up relies on it (owner, outside this repo):**
   1. Custom SMTP in Supabase (Plover Labs) so sign-up and reset emails reach
      everyone. The built-in sender only mails the project team.
   2. Password reset: merge website #193, add
      `https://tryplover.com/reset-password` to Supabase Redirect URLs, and set
      the Reset Password template link to
      `https://tryplover.com/reset-password?token_hash={{ .TokenHash }}&type=recovery`.
   3. Payments: the live pricing page says "Pricing to be announced", so the
      trial line's **See plans** has nowhere to pay. Create the Stripe product
      and prices, set `STRIPE_PRICE_*` on Render and `VITE_STRIPE_PRICE_*` on
      Cloudflare, merge website #191, test with card 4242…, then go live
      (webhook events `checkout.session.completed`,
      `customer.subscription.updated`, `customer.subscription.deleted`).
3. **Release gate for Pro:** real Google sign-in and Calendar consent with the
   production OAuth client; Settings, popup and History checked in light and
   dark.

## 4. Beta test checklist

Build: copy `extension/.env.example` to `extension/.env` and fill in the
Supabase URL and anon key and the Google client ID. Then `pnpm install &&
pnpm build` and load `extension/.output/chrome-mv3` unpacked. Google sign-in
and Calendar need this unpacked ID's `https://<id>.chromiumapp.org/` in
Supabase Redirect URLs and the Google client (`docs/RUNNING.md`); email and
password sign-in works without it.

- [ ] New account: Welcome mentions the 7-day trial; the trial line shows
      under Focus mode; a 4th blocked site and a custom block length work.
- [ ] Account older than 7 days: Free limits apply (3 sites, 15 or 25 min, 7
      days of Insights) and the one-time "You're on Free" line shows; × hides
      it for good.
- [ ] Sign out and sign in as another account: no trial notice carries over.
- [ ] In-page panel: Sandy plays a different reaction on each open; a short
      window shrinks the panel as one block; corners are clean in light and
      dark.
- [ ] Timer: Just 5 min, Skip to break / Skip break, the Keep going? offer,
      the Stopwatch (Pro only; Free sees an upgrade note in Stopwatch mode).
- [ ] Settings → Focus → Timer presets: save and use one on Pro; Free sees an
      upgrade note.
- [ ] Focus mode blocks a listed site and the blocked page returns you.
- [ ] Forgot password sends an email (only to team addresses until SMTP).
- [ ] Chrome stays responsive when the bird first draws (the v0.3.1 freeze).

## 5. Owner decisions needed

1. **Issues waiting on a yes/no (later):** #617 blocked-site attempts in
   History, #618 buddy bond, #623 new-tab companion.
2. **Protect `main`:** target the default branch in the ruleset, require the
   "Typecheck / Lint / Test" check, and require code-owner review if
   `.github/CODEOWNERS` should block merges.
3. **Store icon:** upload `docs/launch/store-assets/store-icon-128.png` by hand
   in the Web Store dashboard.
4. **From the 2026-12-19 code audit** (notes in git history under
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
  `buddy-keyboard.spec.ts › Tab reaches it…`.
- **Trial edges:** a trial can run up to 6 h past its end (6 h plan refresh),
  and for those hours neither the trial line nor the ended notice shows.
  Accounts created more than 7 days before release get no trial. The ended
  notice follows one account per device: after A, then B, then A again on one
  browser, A loses an unseen notice.
- **Website copy:** the FAQ still says "AI only suggests steps…" (AI removed
  2026-12-09); the `PlanPreview` placeholder says "work blocks up to 15
  minutes". Website #171 fixes the pricing copy.
- **Store screenshot:** regenerate `docs/launch/store-assets/screenshot-2-steps.png`
  from `source/store.html`; it still shows the AI-era caption and button.
- **Privacy notice:** check the published notice covers usage reporting
  (#730) before public claims.

## 7. Later

- Planned features with an issue: #621 (weekly goal, recap, wrap-up), #619
  (store listing presence).
- From #735: merge `base.css` and `Panel.css`; separate timer transitions from
  alarm and storage effects. (`Panel.tsx` was split by view in #777.)
- Pricing: student discount, free blocklist 3 → 5 if users complain, lifetime
  plan.
- Before stopwatch time goes into Insights: agree how pauses and sessions
  across midnight count.
- Leftovers from #746 (closed unmerged 2026-12-17; check each still applies):
  group Insights top tasks by title, not task ID; make day and week navigation
  distinct; give total focus time more weight.
