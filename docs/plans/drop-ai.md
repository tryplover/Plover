# Drop AI step suggestions

Context: AI (Gemini via plover-server) is scrapped because of compute cost. Task steps are written by hand. Supabase sign-in stays (paid plan later).

## Checklist
- [x] Delete `features/tasks/decompose.ts`, its two tests, the `task/decompose` command (messages, worker handler, controller UNQUEUED list, auth GATED list)
- [x] Remove `getAccessToken` (only plover-server used it) and its tests; keep `withTimeout` (calendar uses it)
- [x] TaskBreakdown: "Add steps" primary opens the steps editor with one empty focused step; keep "Just start"; Enter in title opens editor
- [x] Remove `WXT_PLOVER_BACKEND_URL` (.env.example, ci.yml, release.yml, RELEASING.md, RUNNING.md)
- [x] Copy: manifest description, welcome page, README, AGENTS.md, store listing, web-store doc, qa-loop
- [x] DESIGN.md: §1.1, §1.5, §2.1, §3.1, §4.3, §4.9, §6, §7 (paused note), §11 history line
- [x] CLAUDE.md, PR template allowlist line
- [x] Skills `plover-auth`, `plover-env-and-backend`, `plover-testing`, `plover-extension-wxt` kept true
- [x] e2e selector updated; `pnpm typecheck && pnpm lint && pnpm test && pnpm build` green
- [x] Push `claude/drop-ai-breakdown`
- [ ] Not done: regenerate `docs/launch/store-assets/screenshot-2-steps.png` from the updated `source/store.html` (caption and popup button changed); `pnpm e2e` not run here

## Notes
- The manifest never had a plover-server host_permissions entry (worker fetches need none), so nothing to remove there.
- No dependencies became unused (the call used `fetch`; `withTimeout` is still used by Calendar).

## PR description (ready to paste)

**Title:** Remove AI step suggestions; steps are written by hand

## What
AI is off for now (compute cost). Removes the Gemini / `plover-server` step-suggestion path and the copy that promised it.

- Task entry: **Break it down** becomes **Add steps** (opens the steps editor with one empty focused step); **Just start**, **Start**, **Add to list**, keyboard behaviour and accessibility are unchanged.
- Deleted `features/tasks/decompose.ts`, the `task/decompose` command, its handler, the rate-limit notice, the "Thinking..." state, `getAccessToken` (only plover-server used it) and the related tests.
- Removed `WXT_PLOVER_BACKEND_URL` (`.env.example`, `ci.yml`, `release.yml`, docs). Manifest permissions are unchanged.
- Manifest `description` (store summary) and welcome copy no longer mention AI or suggested steps; store listing, web-store checklist/data-use text, README, AGENTS.md, CLAUDE.md, PR template, RUNNING/RELEASING and the `plover-auth` / `plover-env-and-backend` skills updated.
- DESIGN §1.1, §1.5, §2.1, §3.1, §4.3, §4.9, §6, §7 (now "paused") rewritten; §11 history line added.
- Supabase sign-in is untouched.

## Design doc
Updated `docs/DESIGN.md` (user-visible behaviour and outbound-host change).

## Not in this PR
Regenerate `screenshot-2-steps.png` for the store; the `plover-server` repo is untouched.

## Verification
`pnpm typecheck && pnpm lint && pnpm test` green (47 files, 574 tests); `pnpm build` ok.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01FkpELV2xmHwMDptKjaYpEA
