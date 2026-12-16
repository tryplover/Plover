---
name: plover-auth
description: Use when deciding where new sign-in UI should live, when touching extension/src/features/auth/*, when a command wrongly asks the user to sign in, or when adding a backend call that needs the caller's Supabase identity.
---

# Plover auth: unified on Supabase

## Overview

Auth is unified end-to-end on Supabase (Google OAuth, email/password, and the tryplover.com handoff). The extension makes no backend calls that carry the token today: the Supabase session only gates commands (`GATED_COMMANDS`) and identifies the user for the upcoming paid plan (`public.profiles.plan` in the website's Supabase project). There is no separate Plover token, deep link or `X-Plover-Auth-Token` header. The old `plover-server` Bearer-token path was removed with AI on 2026-12-09.

## Quick reference

| Symptom / error                                                                            | Fix                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tempted to add a second/parallel sign-in mechanism (separate token, separate OAuth client) | Don't. Supabase is the single identity system across the extension, `plover-website`. Extend `extension/src/features/auth/` instead.                                                                                                                                                             |
| `launchWebAuthFlow` sign-in or Calendar auth fails with a redirect mismatch                | The redirect `https://<extension-id>.chromiumapp.org/` must be registered in Supabase (Redirect URLs) and on the Google OAuth **Web application** client; see `docs/RUNNING.md` section "Chrome extension".                                                                                                     |
| Extension asks to sign in again soon after a tryplover.com `/connect` hand-off (popup shows the full sign-in box; Supabase auth logs show `logout?scope=global` then plover-server `GET /user` → `session_not_found`) | A `supabase.auth.signOut()` somewhere (website nav, `/connect` "Not you?") used the default `scope: 'global'`, which revokes the extension's session too. Every sign-out outside the extension must pass `{ scope: 'local' }` (fixed in plover-website #163). Diagnose with Supabase `query_logs` on `auth_logs`/`edge_logs` around the time. |
| New auth command whose handler awaits `signedIn()` hangs (tests time out, later tests cascade) | `signedIn()` calls `enqueue`; a queued command awaiting it deadlocks. Add the command type to `UNQUEUED_COMMANDS` in `extension/src/worker/controller.ts` (as `auth/google`, `auth/password`, `auth/handoff`). |
