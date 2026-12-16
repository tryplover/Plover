# Paywall and payments: status and roadmap

Status: in review (2026-12-16). This file is the hand-off for the paywall work. Delete it in the
PR that finishes the work, and keep anything still true in `docs/DESIGN.md` (§4.16 Plans and limits).

## 1. Owner decisions (2026-12-15)

| Item | Decision |
| --- | --- |
| Price | **$1.99 USD / month** and **$14.99 USD / year** (37% off). No lifetime plan at launch. |
| Free | Pomodoro timer, focus mode, buddy, Google Calendar, history, export, **up to 3 blocked sites**, **15 or 25 min work blocks**, **last 7 days of insights** |
| Pro | Unlimited blocked sites, any work-block length (5–90 min), stopwatch, full insights history |
| Trial | 7 days of Pro after sign-up. No card. |

These replace the website placeholder ($4.99 / $53.89) and the research proposal in issue #662
($3.99 / $29.99 / $59.99 lifetime).

Stripe fee note: a card payment costs about 2.9% + $0.30. That is about 18% of $1.99 and 5% of
$14.99, so the yearly plan has the better margin.

## 2. How it works

```mermaid
flowchart LR
  subgraph EXT["Extension: tryplover/Plover"]
    A["#726 Plan model: reads profiles.plan, trial from created_at"]
    B["#727 Enforce: Free 3 sites, 15/25 min"]
    C["#731 Upsell UI: Upgrade, Settings > Plan"]
    D["#751 Trial: 7 days Pro, no card"]
    A --> B --> C --> D
  end
  subgraph WEB["Website: plover-website #191"]
    P["/pricing (behind PRICING_ENABLED)"]
    S["Express server: verifies Supabase token, 2 known prices"]
  end
  ST[("Stripe")]
  DB[("Supabase profiles: plan, stripe_customer_id")]
  C -- "Upgrade opens tab" --> P
  P -- "Bearer token + priceId" --> S
  S -- "Checkout / Portal" --> ST
  ST -- "webhook: subscription status" --> S
  S -- "paid / free" --> DB
  DB -- "every 6 h, sign-in, Refresh" --> A
```

- The source of truth for the plan is `public.profiles.plan` (`'free' | 'paid'`) in the live
  Supabase project. Only the Stripe webhook server writes it (service role).
- The extension worker caches the plan in `chrome.storage.local` (`local.plan`) and enforces the
  limits. The UI only explains them.
- The trial needs no database change: it ends at `auth user.created_at + 7 days`.

## 3. Work done

### 3.1 Extension (tryplover/Plover), four stacked PRs

Merge in this order. Each PR is built on the one before it.

| PR | Branch | What it does |
| --- | --- | --- |
| #726 | `claude/paywall-1-plan` | Reads `profiles.plan` at sign-in, at startup, every 6 h and on **Refresh**. Keeps the last plan for 7 days if Supabase cannot be reached. Signed out is Free. `WXT_DEV_PLAN=paid` forces Pro in dev builds only. |
| #727 | `claude/paywall-2-enforce` | The worker enforces Free: only the first 3 blocklist entries get blocking rules (the rest stay saved and come back with Pro); work blocks are 15 or 25 min (other saved lengths run as 25, and the setting is kept). |
| #731 | `claude/paywall-3-ui` | At 3 sites the add field becomes an upgrade note; sites after the third show a lock. Settings > Focus shows a 15 / 25 choice. New Settings > Plan section: plan name, **Upgrade** / **Manage plan**, **Refresh**. |
| #751 | `claude/paywall-4-trial` | 7-day trial from `created_at`. Settings shows "Plover Pro trial · ends <date>" and the price after the trial. A paying user stores no trial end. |

Done in this thread (2026-12-15/16):

- The stack was 24 commits behind `main` with conflicts in `docs/DESIGN.md`,
  `features/auth/worker.ts` and `features/timer/worker.ts`. `main` was **merged** in (no rebase,
  no force-push). The Dec 13 changes on `main` (Plover's own Google OAuth client, "Just 5 min"
  fixes, AI removal, usage stats) were kept.
- Added the trial (#751), and fixed a bug where a paying user still saw "trial".
- Checks: all four branches pass `pnpm typecheck && pnpm lint && pnpm test` (696 tests on the top
  branch).

### 3.2 Website (tryplover/plover-website), PR #191 (branch `claude-threads`)

Server security fixes in `server/server.js`:

| Before | After |
| --- | --- |
| Checkout accepted any `userId` from the browser | Requires `Authorization: Bearer <Supabase access token>`, verified with `supabase.auth.getUser` |
| Checkout accepted any price ID | Only `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL` (new env vars) |
| "Manage plan" used a checkout session ID from `localStorage` | Finds `profiles.stripe_customer_id` for the signed-in user; works on any device |
| `customer.subscription.updated` was ignored, so a failed payment never removed Pro | `active`, `trialing`, `past_due` → `paid`; anything else → `free` |

- Checkout reuses the existing Stripe customer when the profile has one.
- `server/server.test.js`: 12 tests. Added `vitest` and `supertest` dev dependencies (the old test
  script could not run).

Pricing page (`src/routes/Pricing.jsx`, `src/locales/en.json`):

- New prices, "Save 37%", "7-day free trial of Pro, no card needed".
- The real Free vs Pro feature list. The old rows (AI breakdown, task counts, overlay themes) are
  removed.
- The Monthly/Annually switch is styled and has `role="switch"` (it showed as a plain checkbox).
- "Manage Subscription" shows only to signed-in users with a Stripe customer.
- Page title: "Pricing — Plover Pro from $1.99/month".
- `stripe-setup.md`, `stripe-production-deployment.md`, `render.yaml`, `.env.example` updated.

### 3.3 Stripe

Not done. The connected Stripe key is a restricted test key with no "Products Write" permission,
so the product and prices could not be created from a session.

### 3.4 Insights (other thread)

Insights are built in another thread. Rule for that thread: free users see the last 7 days, Pro
and trial users see all history. Add `FREE_LIMITS.insightsDays = 7` and a pure helper in
`extension/src/features/plan/limits.ts`, read the plan from `local.plan`, and explain the limit
with the existing `UpgradeNote` component (DESIGN §5.2: "A limit explains itself where it bites").

## 4. Roadmap

### Phase 1: test mode (owner)

1. In Stripe (test mode), create the product "Plover Pro" with two recurring prices: $1.99 USD /
   month and $14.99 USD / year. Or enable Products Write and Prices Write on the restricted key so
   a session can create them.
2. On Render (server), set `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL` to the new price IDs.
3. On Cloudflare (site build), set `VITE_STRIPE_PRICE_MONTHLY` and `VITE_STRIPE_PRICE_ANNUAL` to
   the same IDs.
4. Merge plover-website #191.

### Phase 2: end-to-end test (test mode)

1. Sign up with a new account. Settings > Plan shows the trial; Pro limits apply.
2. Upgrade with test card 4242 4242 4242 4242. The webhook sets `plan = 'paid'`.
3. In the extension, click **Refresh** in Settings > Plan. It shows "Plover Pro".
4. Cancel in the billing portal. The plan goes back to Free.
5. Use an account older than 7 days with no payment. It is Free: 3 sites, 15 / 25 min.

### Phase 3: merge the extension stack

Merge #726 → #727 → #731 → #751 in order (GitHub-native async merge for stacks; see the
`restack` and `plover-git-safety` skills). Each PR must be green on its own.

### Phase 4: Pro features that the pricing page lists

- Stopwatch: #737 (draft, stacked on #731). Note that the "Phase 1" stack (#739 → #743) also adds
  a stopwatch. Decide which one to keep.
- Insights: the other thread, with the 7-day free limit.
- Both must merge before launch, or the pricing page must mark them "coming soon".

### Phase 5: go live

1. In Stripe live mode, create the live product and prices and a live webhook endpoint
   (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`).
2. Set the live keys, webhook secret and price IDs on Render and Cloudflare.
3. Set `PRICING_ENABLED = true` in `plover-website/src/config/features.js`.
4. Release the extension (`plover-release` skill).

### Later (not planned yet)

- Student discount (the research suggests 30% off).
- Raise the free blocklist limit to 5 if free users complain (one change in `limits.ts`).
- A lifetime plan.

## 5. Known limits and open items

- A trial can continue for up to 6 hours after it ends (the plan refreshes every 6 h). The code
  marks this with a `ponytail:` comment.
- Users created more than 7 days before release get no trial.
- No screenshot of the Settings trial line yet: it needs a signed-in extension build.
- The website FAQ still says "AI only suggests steps…". AI was removed on 2026-12-09; fix the copy.
- The `PlanPreview` placeholder on the website (shown while `PRICING_ENABLED` is false) still says
  "work blocks up to 15 minutes".
