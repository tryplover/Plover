# Plan: paywall + payments to launch

Status: planned (2026-12-15). Builds on the paywall stack (#726 → #727 → #731, plan in
`docs/plans/paywall.md` on those branches) and the Stripe server in `tryplover/plover-website`.

## Decisions (owner, 2026-12-15)

- Prices: **$1.99/month, $14.99/year**, USD. No lifetime plan.
- Pro: unlimited blocked sites (free 3), custom work-block lengths (free 15 or 25 min),
  stopwatch (#737), full insights history (free: last 7 days; insights built in another thread).
- Trial: **7 days of Pro from sign-up, no card**.

## Trial: no schema change

The trial ends at `auth user.created_at + 7 days`. The worker already reads the Supabase
session in `fetchPlan`; it reads `session.user.created_at` from the same call. No new column,
no migration, and it works for users who never visit the website (the website creates
`profiles` rows; the extension does not).

- `limits.ts`: `TRIAL_MS = 7 days`; `PlanFetch` ok gains `trialEndsAt: number | null`;
  `PlanState` gains `trialEndsAt: number | null` (default null). Effective plan is `paid`
  when `profiles.plan = 'paid'` or `now < trialEndsAt`. Pure, tested.
- Settings > Plan shows "Plover Pro trial, ends <date>" with **Upgrade** while on trial.
- Users created more than 7 days before release get no trial. Accepted (pre-launch).

## Extension (tryplover/Plover)

1. Rebase the stack onto `main` (conflicts: `docs/DESIGN.md`, `features/auth/worker.ts`,
   `features/timer/worker.ts`). Each PR green on its own.
2. Settings price line: $1.99/mo or $14.99/yr (commit `f5ef6c8` added the old price).
3. Trial (above), on top of #731. DESIGN §4.16 updated.

## Website (tryplover/plover-website)

1. `server/server.js`:
   - `/create-checkout-session` and `/create-portal-session` require
     `Authorization: Bearer <supabase access token>`; the server calls
     `supabase.auth.getUser(token)` and uses that user id (never a body `userId`).
   - Checkout: only the two known price ids (env) are accepted; reuse
     `profiles.stripe_customer_id` when present.
   - Portal: customer from `profiles.stripe_customer_id`, not a checkout session id.
     Drop `localStorage.stripe_session_id`.
   - Webhook `customer.subscription.updated`/`deleted`: `plan = 'paid'` when status is
     `active`, `trialing` or `past_due`, else `'free'`.
   - One test file covers the auth check and the status mapping (`server/server.test.js`).
2. Pricing page copy (`src/locales/en.json` and other locales): $1.99 / $14.99
   ("$1.25/mo billed yearly"), the real feature list, "7-day free trial, no card".
   Remove AI breakdown and task-count rows.
3. Docs: `stripe-setup.md`, `stripe-production-deployment.md` prices.

## Stripe (owner)

Test mode: product "Plover Pro", prices $1.99/month and $14.99/year. The connected key lacks
product write, so the owner creates them or grants `product_write` + `price_write`.

## Verification

- Extension: `pnpm typecheck && pnpm lint && pnpm test` on each stack branch.
- Website: `npm test` in `server/` and the site build.
- End to end (test mode): sign up → trial shows Pro → upgrade with card 4242… → webhook sets
  `paid` → extension **Refresh** shows Pro → cancel in portal → `free`.
