# Plan: freemium plans and limits (paywall)

Status: in progress. This file is the hand-off; keep the checklist accurate.

## Context

Plover goes freemium (product decision 2026-12-09). Free vs **Plover Pro** (`paid`).
Pro unlocks:

- blocking **more than 3 sites** (free: up to 3 enforced sites),
- Pomodoro **custom work-block lengths** (free: choose 15 or 25 min; owner decision 2026-12-09).

Entitlement source of truth: Supabase `public.profiles.plan` (`'free' | 'paid'`),
written only by the Stripe webhook in the website repo. RLS already lets a signed-in
user `select` their own row (`plover-website/supabase/migrations/20261108000000_profiles.sql`).
Upgrading happens on `https://tryplover.com/pricing`.

The worker is the source of truth for enforcement; the UI only explains it.

## Decisions

- **One limits file:** `extension/src/features/plan/limits.ts` holds `FREE_LIMITS`
  (`maxBlockedSites: 3`, `workMinutePresets: [15, 25]`, `defaultWorkMinutes: 25`) and every pure helper. Change numbers there only.
- **Where the plan lives:** `LocalState.plan: { plan: Plan; checkedAt: number }`
  (default `{ plan: "free", checkedAt: 0 }`) in `chrome.storage.local`. Only the worker
  writes it. `checkedAt` is the last *successful* check.
- **Refresh:** on sign-in (all three sign-in paths), on startup/install (`reconcile`), every
  6 h (`plan-refresh` alarm), and on the `plan/refresh` command (pages send it, e.g. the
  Settings **Refresh** button or after coming back from the pricing page). The network read
  runs outside the command queue (like auth); only the write is queued.
- **Grace rule:** signed out => free immediately. A failed read (offline, Supabase down,
  timeout) keeps the last known plan for up to 7 days after the last successful check
  (`PLAN_GRACE_MS`); after that a failed read falls back to free. A successful read with no
  profile row => free.
- **Dev override:** `WXT_DEV_PLAN=paid|free` in `extension/.env.local` forces the plan, only
  when `import.meta.env.DEV` is true (never in production builds; `devPlanOverride` ignores it
  otherwise).
- **Blocking downgrade:** keep the whole list. On free, only the first 3 entries (list order)
  get DNR rules / tab redirects / peeks; the rest are shown as locked in the UI. Upgrading
  re-enables them with no data loss.
- **Timer downgrade:** keep `settings.workMinutes`. On free the worker clamps the effective
  work length to 15 or 25 min (other settings run as 25) wherever a work phase begins (start, resume of a parked task,
  break-to-work tick, skip, `endBy`) and when a paused block resumes. Breaks unaffected.
  The UI shows the effective value.
- **Plan changes mid-session:** when the stored plan changes and blocking is on, the worker
  reapplies the rules at once. A running work block is clamped at its next start/resume.

## Checklist

### Branch 1 `claude/paywall-1-plan` (entitlement model)

- [x] `features/plan/limits.ts` pure helpers + tests (`tests/features/plan/limits.test.ts`)
- [x] `LocalState.plan` + `DEFAULT_LOCAL.plan` (`shared/types.ts`, `shared/storage.ts`)
- [x] `plan/refresh` command (`shared/messages.ts`), unqueued in `worker/controller.ts`
- [x] `features/plan/worker.ts`: `fetchPlan` (Supabase `profiles`), `refreshPlan`, alarm,
      handler, sign-out => free; tests (`tests/features/plan/worker.test.ts`)
- [x] Hook refresh into sign-in (`features/auth/worker.ts`), `reconcile`, background registration
- [x] Dev override `WXT_DEV_PLAN` (dev builds only)
- [x] `PRICING_URL` in `shared/links.ts`
- [x] DESIGN.md: §3 state, new §4.15 Plans and limits, §6 note, §11 history
- [x] `pnpm typecheck && pnpm lint && pnpm test` green; push

### Branch 2 `claude/paywall-2-enforce` (worker enforcement)

- [x] Blocking: `enforcedBlocklist` used by `setBlocking`, `reapplyBlocking`, `peek`
      (`features/blocking/worker.ts`); plan change reapplies rules
- [x] Timer: effective config (`clampWorkMinutes`) in every `timerConfig` use in the worker;
      `endBy` clamped in `startTimerNow`; parked `remainingMs` clamped in `resumeTaskNow`
      (via `startTimerNow`); paused block clamped on resume
- [x] Tests for every path (blocking worker, focus worker, timer worker, tasks worker);
      existing tests that assume 25-min blocks / >3 sites seed `plan: paid`
- [x] DESIGN.md §4.5, §4.6, §4.15
- [x] green; push

### Branch 3 `claude/paywall-3-ui` (upsell UI)

- [x] `UpgradeNote` component (line + **Upgrade** button opening `PRICING_URL`)
- [x] `BlockList`: `limit` prop; at the limit replace Add field / chips / Block row with the
      note; locked rows greyed with a lock icon (Remove still works)
- [x] Settings work-block length on free: a 15 / 25 choice plus "Custom lengths with Plover Pro" + Upgrade; a non-preset saved value shows as 25
- [x] Settings **Plan** section: Free / Plover Pro, Upgrade or Manage plan link, **Refresh**
- [x] Popup Blocking view passes the limit
- [x] DESIGN.md §4.6, §4.11, §4.15, §5.2 if a principle is added
- [x] green; push

### After all three (if time)

- [x] Manual test checklist (below)

## Manual test checklist

Build with `pnpm dev` (dev build). Sign in. Toggle the plan with `WXT_DEV_PLAN=paid|free` in
`extension/.env.local` (restart `pnpm dev`) and press **Refresh** in Settings > Plan.

Free:
- [ ] Settings > Plan reads "Plover Free" with **Upgrade**; **Upgrade** opens tryplover.com/pricing in a new tab; returning to Settings refreshes the plan.
- [ ] Settings > Focus: Work block is a 15 min / 25 min choice with "Custom lengths with Plover Pro." + **Upgrade**. Pick 15, start a block: ring shows 15:00.
- [ ] Write `workMinutes: 40` to `storage.sync` (service worker console): Settings shows 25 selected and says the 40-min setting comes back with Pro; a new block is 25:00.
- [ ] Blocking (popup and Settings): add 3 sites; the add field, **Block <domain>** row and chips are replaced by "The free plan blocks up to 3 sites…" + **Upgrade**.
- [ ] With 5 sites saved (write via console), sites 4-5 are dashed with a lock; **Block sites now** blocks only the first 3; visiting site 5 is not blocked; **Remove** still works on locked rows.
- [ ] Parked task with 40 min left resumes as a 25-min block.

Pro (`WXT_DEV_PLAN=paid`, **Refresh**):
- [ ] Plan reads "Plover Pro" with **Manage plan**; no upgrade notes anywhere; Work block is the 5-90 stepper.
- [ ] With blocking on and 5 sites, refreshing to Pro blocks all 5 at once; refreshing back to Free drops to 3 at once.

Offline / sign-out:
- [ ] Pro, go offline, **Refresh**: still Pro ("Couldn't check" is fine). Sign out: plan becomes Free.

Automated: `pnpm build && pnpm e2e` covers the free blocklist limit (Settings and popup), the 15/25 choice and the 25:00 waiting block (`tests/e2e/settings.spec.ts`, `wait-after-break.spec.ts`).

## PR descriptions

### PR 1: `claude/paywall-1-plan` -> `main`

Title: `feat(plan): freemium entitlement model (Free / Plover Pro)`

```markdown
## Summary

First PR of the paywall stack. Adds the entitlement model only, with no enforcement or UI yet:
`features/plan/limits.ts` holds `FREE_LIMITS` (3 blocked sites, 15 or 25 minute work blocks) and the
pure helpers the next PRs use. The worker caches the user's Supabase `profiles.plan` in
`local.plan` (`{ plan, checkedAt }`, default free) and refreshes it on sign-in, startup, every
6 h and on a new `plan/refresh` command. A failed read keeps the last plan for 7 days (offline
grace); signed out is free. `WXT_DEV_PLAN=paid` forces Pro in dev builds only.

Stack: **1 plan** -> 2 enforce -> 3 UI. Plan: `docs/plans/paywall.md`.

## Test plan

- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes (new: `tests/features/plan/limits.test.ts`, `tests/features/plan/worker.test.ts`, sign-in/out cases in `tests/features/auth/worker.test.ts`)
- [ ] Manually exercised: sign in with a `paid` profile row, open the service worker console, `chrome.storage.local.get("plan")` shows `paid`; sign out shows `free`

## Design check

- [x] Checked the diff against docs/DESIGN.md (§2.3: only the worker writes `local.plan`; the network read runs outside the queue and only the write is queued)
- [x] Updated `docs/DESIGN.md`: §3.2 `LocalState.plan`, new §4.15 Plans and limits, §4.9, §6 (Supabase use widened to the user's own `profiles` row), §11
- [x] No new outbound hosts (Supabase is already allowlisted)
- [x] No new permissions

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01FkpELV2xmHwMDptKjaYpEA
```

### PR 2: `claude/paywall-2-enforce` -> `claude/paywall-1-plan`

Title: `feat(plan): enforce free limits in the worker (3 sites, 15 or 25 min blocks)`

```markdown
## Summary

Second PR of the paywall stack. The worker, not the UI, enforces the free plan:

- **Blocking:** only the first 3 blocklist entries (list order) get DNR rules, open-tab
  redirects and peeks on free (`enforcedBlocklist`). The list itself is kept; the rest are
  "locked" until the user upgrades or removes some. A plan change while blocking is on
  re-applies the rules at once (`storePlan`, also used by sign-out).
- **Timer:** work blocks are 15 or 25 min on free (any other setting runs as 25) wherever a work phase begins: start,
  `endBy` (meeting shorten, focus mode), resuming a parked task with more time left, break ->
  work ticks (running or waiting for Start), Skip into work, and resuming a paused block.
  Breaks are untouched. `settings.workMinutes` is kept; only the effective value is clamped.

Existing timer/task/focus worker tests now seed `plan: paid` (they test timer behaviour, not
plans); the free behaviour is covered in `tests/features/plan/enforcement.test.ts`. The
`wait-after-break` e2e now still expects a 25:00 block (25 is a free preset).

Stack: 1 plan -> **2 enforce** -> 3 UI. Plan: `docs/plans/paywall.md`.

## Test plan

- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes
- [ ] Manually: free account, 5 sites on the list, turn **Block sites now** on: only the first 3
      are blocked; set `WXT_DEV_PLAN=paid` in a dev build and **Refresh**: all 5 blocked. Start a
      block with a 25-min setting on free: ring shows 15:00.

## Design check

- [x] Checked against DESIGN §2.3 (enforcement stays in the worker and the queue), §6 (no change)
- [x] Updated `docs/DESIGN.md` §4.5, §4.6, §4.15, §11
- [x] No new outbound hosts
- [x] No new permissions

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01FkpELV2xmHwMDptKjaYpEA
```

### PR 3: `claude/paywall-3-ui` -> `claude/paywall-2-enforce`

Title: `feat(plan): upsell UI for the free plan limits`

```markdown
## Summary

Third PR of the paywall stack: the UI that explains the free limits the worker already enforces.

- `UpgradeNote`: one muted line + a secondary **Upgrade** button that opens tryplover.com/pricing
  and refreshes the plan when the page regains focus.
- `BlockList` (popup Blocking view and Settings): at 3 sites on Free the add field, **Block
  <domain>** row and chips are replaced by "The free plan blocks up to 3 sites. Get Plover Pro for
  unlimited." Sites past the third show locked (dashed, lock icon, still removable).
- Settings > Focus: on Free the work length is a **15 min / 25 min** choice with "Custom lengths
  with Plover Pro." A saved custom length shows as 25 and the note says it comes back with Pro.
  Pro keeps the stepper.
- Settings > **Plan**: Plover Free / Plover Pro, **Upgrade** / **Manage plan**, and **Refresh**
  (`plan/refresh`) with the last-checked time. Opening Settings refreshes once.
- Popup and panel use the effective work length ("25 min block", meeting-conflict check).
- DESIGN §4.11, §4.15, new §5.2 rule "A limit explains itself where it bites", §11.

Stack: 1 plan -> 2 enforce -> **3 UI**. Plan and manual checklist: `docs/plans/paywall.md`.

## Test plan

- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes
- [x] `pnpm test` passes (new `tests/ui/block-limit.test.tsx`)
- [x] `pnpm build && pnpm e2e` for `settings.spec.ts`, `popup-flow.spec.ts`, `wait-after-break.spec.ts` (local Chrome): new free-plan limit tests for Settings and the popup, the 15/25 choice
- [ ] Manual checklist in `docs/plans/paywall.md`

Screenshots: `extension/tests/e2e/.screens/settings-plan-free.png`, `settings-plan-section.png`,
`popup-blocking-limit.png`, `settings-1-work-block.png` (from the e2e run).

## Design check

- [x] Checked against DESIGN §2.3 (pages only send `plan/refresh` and read `local.plan`), §5.2, §6
- [x] Updated `docs/DESIGN.md`
- [x] No new outbound hosts (pricing opens as a tab, not a request)
- [x] No new permissions

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01FkpELV2xmHwMDptKjaYpEA
```
