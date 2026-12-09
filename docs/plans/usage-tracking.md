# Plan: usage tracking (product analytics)

Goal: see how people use Plover: when accounts were created, when each user last
opened Plover, and which features they use. Built on the Supabase project the
extension already talks to, so no new outbound host.

## Decisions

- **Store:** one Supabase table `public.usage_events` (SQL in
  `docs/analytics/usage_events.sql`). Rows are inserted by the signed-in user
  with the publishable key; RLS lets a user insert only their own rows and read
  none. "Account created" is `auth.users.created_at` (already there); "last
  opened" is `max(occurred_at)` of `opened` events (a view does it).
- **What is sent:** event name, a small `props` object of counts/enums/booleans,
  extension version, client timestamp, client UUID. **Never** task titles,
  step text, domains, URLs, calendar data or anything from the page.
- **Outbox:** the worker appends events to `LocalState.usage.outbox` in
  `storage.local` (capped at 500, oldest dropped). A flush sends the outbox to
  Supabase when signed in; rows are upserted on `client_id` (ignore duplicates)
  so retries are safe. Events recorded before sign-in (install) are sent after
  sign-in, giving an install → sign-up funnel.
- **Opt-out:** `settings.shareUsage` (default `true`), a switch in Settings →
  Account: "Share usage stats". When off, nothing is recorded and the outbox is
  cleared.
- **Volume:** `opened` is recorded at most once per surface per 30 minutes.

## Events

| Event | Where it comes from | props |
|---|---|---|
| `installed` | `runtime.onInstalled` reason `install` | — |
| `updated` | `runtime.onInstalled` reason `update` | `from` (previousVersion) |
| `signed_in` | `auth/google`, `auth/password` signIn, `auth/handoff` ok | `method`: google/password/handoff |
| `signed_up` | `auth/password` signUp ok | `confirmEmail`: boolean |
| `opened` | new `usage/opened` command from pages | `surface`: popup/panel/options/history/welcome/blocked |
| `breakdown_requested` | `task/decompose` | `aiFailed`, `steps` (count), `limited` (bool) |
| `task_created` | `task/save` when the task is new | `steps` (count) |
| `task_done` | `task/markDone` | — |
| `timer_started` | `timer/start`, `task/resume`, `task/startRecent` | `via`: command type, `justFive` |
| `pomodoro_completed` | timer event `work-block-completed` | `blocksCompleted` |
| `checkin_answered` | `checkin/answer` | `picked`: stepId !== null |
| `focus_set` | `focus/set` | `on` |
| `blocking_set` | `blocking/set` | `on`, `sites` (blocklist length) |
| `peek_used` | `blocking/peek` | `minutes` |
| `calendar_connected` / `calendar_disconnected` | those commands | — |

## Files

### New: `extension/src/features/usage/events.ts` (pure, TDD)
- `type UsageSurface = "popup" | "panel" | "options" | "history" | "welcome" | "blocked"`, `USAGE_SURFACES`, `isUsageSurface`.
- `interface UsageEvent { id: string; event: string; props: Record<string, string | number | boolean>; at: number; version: string }`.
- `eventForCommand(cmd: Command, result: CommandResult): { event, props } | null` — the mapping table above (only on `result.ok`; for `task/save` use `result.data.created`; for `task/decompose` read `data.steps.length`, `data.aiFailed`, `data.limitedFor`). Returns null for unmapped commands and for `usage/opened`.
- `shouldRecordOpen(lastOpened: Record<string, number>, surface, nowMs): boolean` (30 min window).
- `appendToOutbox(outbox, events, cap = 500)` — append, keep newest `cap`.
- `removeSent(outbox, sentIds)`.
- `toRow(e: UsageEvent)` → `{ client_id, event, props, ext_version, occurred_at: ISO string }`.

### New: `extension/src/features/usage/worker.ts`
- `recordUsage(event, props)`: if `settings.shareUsage`, `enqueue` an append of a new `UsageEvent` (`crypto.randomUUID()`, `Date.now()`, manifest version). Fire-and-forget safe (don't await from inside another enqueue).
- `recordCommand(cmd, result)`: `eventForCommand` → `recordUsage`.
- `flushUsage()`: not queued for the network part. Skip if `needsSignIn` or setting off. Snapshot outbox (≤100 rows), `getSupabase().from("usage_events").upsert(rows, { onConflict: "client_id", ignoreDuplicates: true })`; on success `enqueue` `removeSent`. On error keep the outbox (no throw).
- `registerUsageHandlers()`: handler `usage/opened` (`shouldRecordOpen` → record + update `usage.lastOpened`, then `void flushUsage()`); `onTimerEvent` for `pomodoro_completed`; alarm `usage-flush` every 30 min (`onAlarm(..., { queued: false })`, create in `reconcile`/registration); `storage.onChanged` on `settings` → when `shareUsage` turns false, clear the outbox.

### Edits
- `shared/messages.ts`: add `{ type: "usage/opened"; surface: UsageSurface }` to `Command`; extend `isCommand` validation (surface must be in `USAGE_SURFACES`).
- `worker/controller.ts`: in `run`, after a handler returns, `void recordCommand(cmd, result)` (import from `features/usage/worker`). Not for `usage/opened`.
- `features/tasks/worker.ts`: `task/save` returns `{ ok: true, data: { created: !exists } }`.
- `features/auth/worker.ts`: after a successful sign-in, `void flushUsage()`.
- `entrypoints/background.ts`: `registerUsageHandlers()`; in `onInstalled` record `installed`/`updated`.
- `shared/types.ts`: `Settings.shareUsage: boolean`; `LocalState.usage: { outbox: UsageEvent[]; lastOpened: Record<string, number> }`.
- `shared/storage.ts`: defaults `shareUsage: true`, `usage: { outbox: [], lastOpened: {} }`.
- Pages (`popup`, `panel`, `options`, `task-history`, `welcome`, `blocked` `main.tsx`): on mount `void sendCommand({ type: "usage/opened", surface })`.
- `entrypoints/options/main.tsx`: Account card gets a **Share usage stats** `.plover-toggle` row with helper text "Which features you use and when, never your tasks or sites."
- `docs/DESIGN.md`: new §4.15 "Usage stats"; §3.1/§3.2 (new LocalState/Settings keys, the Supabase table; fix "No Plover server stores user data"); §4.11 Account row; §6 privacy (what's sent, where, opt-out; host list unchanged); §2.1/§2.3 unchanged.
- `docs/analytics/usage_events.sql`: table, indexes, RLS, `user_last_seen` view. `docs/analytics/queries.sql`: sign-ups per day, DAU/WAU, last seen per user, install → sign-up funnel, feature usage counts, week-1 retention.

## Tests
- `tests/features/usage/events.test.ts`: mapping for every row of the table, null for unmapped/failed, `shouldRecordOpen` window, outbox cap, `removeSent`, `toRow`.
- `tests/shared/messages` (or wherever `isCommand` is tested): `usage/opened` valid/invalid surface.
- `tests/worker/sender` stays green: `usage/opened` is NOT in `CONTENT_SCRIPT_COMMANDS`.
- `tests/features/usage/worker.test.ts` with `fakeBrowser` and a mocked `getSupabase`: records only when `shareUsage`, flush removes sent rows on success and keeps them on error, skips when signed out.

## Verify
`pnpm typecheck && pnpm lint && pnpm test` from the repo root.

## Manual step (owner)
Run `docs/analytics/usage_events.sql` in the Supabase SQL editor of the live project (Plover Labs). Until the table exists, flushes fail and events wait in the outbox. Update tryplover.com/privacy to mention usage stats.
