---
name: plover-env-and-backend
description: Use when adding/moving WXT_* env var reads in extension/, when a build is missing Supabase or Google client values, or when someone proposes calling plover-server (AI) from the extension again.
---

# Plover env vars and the (paused) backend

## Overview

The extension reads `WXT_*` vars from `extension/.env` (see `extension/.env.example`): `WXT_SUPABASE_URL`, `WXT_SUPABASE_ANON_KEY`, `WXT_GOOGLE_CLIENT_ID`. WXT bakes them in at build time, so restart `pnpm dev` after editing `.env`.

AI step suggestions and the `plover-server` call were removed on 2026-12-09 (compute cost), together with `WXT_PLOVER_BACKEND_URL` and the `task/decompose` command. The extension makes no Plover-backend calls today.

## Quick reference

| Symptom / error                                              | Fix                                                                                                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edited `extension/.env` but the running extension ignores it | WXT bakes `WXT_*` vars at build time; restart `pnpm dev` (or rebuild).                                                                                              |
| Asked to bring back AI or any `plover-server` call           | It is a design change: re-add the host to DESIGN §6 and the CLAUDE.md allowlist, un-pause DESIGN §7, add the env var to `.env.example`, `ci.yml` and `release.yml`. |
