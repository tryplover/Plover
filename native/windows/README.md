# Plover for Windows (native prototype)

`plover-windows` is a Rust + Win32 prototype of Plover's cross-device focus mode
for Windows 11 x64. It joins the **Focus Sync Hub** (`services/sync-hub`), so a
focus session started on the Mac, iPad, web dashboard or this PC locks every
device, and it enforces focus system-wide on Windows.

Everything lives in this folder; the crate has no dependencies beyond
`windows`, `serde` and `serde_json` (HTTP/SSE is a small std-only client,
because the hub speaks plain HTTP on the tailnet).

## What it does

| Layer | Module | How |
|---|---|---|
| Hub sync | `src/sync.rs`, `src/http.rs` | `GET/PATCH /v1/state`, `GET /v1/events` (SSE, auto-reconnect with backoff, falls back to polling while the stream is down), `POST /v1/devices/<id>/heartbeat` every 10 s and on change with `platform: "windows"`, `shieldActive`, `blockingCapability`, `screenContext`. Works offline: local toggles apply immediately and are flushed to the hub when it comes back. |
| Decision engine | `src/blocker.rs` | Pure `decide(state, target, now)`. **all**: block every app except shell/system processes (`explorer.exe`, `dwm.exe`, `ShellExperienceHost.exe`, `SearchHost.exe`, `LockApp.exe`, `Taskmgr.exe`, `plover-windows.exe`, …) and `allowlistedApps` (case-insensitive file name, bare name, full path, or a known macOS bundle id alias). **blocklist**: block windows showing a `blockedDomains` site (URL host, a domain in the title, the brand word in a browser tab title, or an app named after the site like `TikTok.exe`). Blocked domains are blocked in both modes, even in allowlisted browsers. Peeks open a domain until they expire. The hub's `endsAt` is enforced locally too. |
| Foreground watcher | `src/app.rs` | `SetWinEventHook(EVENT_SYSTEM_FOREGROUND)` + 500 ms reconciliation timer: `GetForegroundWindow` → `GetWindowThreadProcessId` → `QueryFullProcessImageNameW` + `GetWindowTextW` (UWP apps resolved through `ApplicationFrameHost`). |
| Shield | `src/shield_window.rs` | Borderless `WS_EX_TOPMOST \| WS_EX_TOOLWINDOW` window on every monitor, Plover palette, the buddy in the `nudging` pose, "Blocked while focus mode is on", reason, task, live countdown. **Back to work** minimises the blocked window and drops the shield (Esc does the same). **End focus early** asks once more, then patches `focusActive: false` on every device. Alt+F4 doesn't close it. |
| Hosts file | `src/hosts.rs` | Owns only `# BEGIN PLOVER FOCUS … # END PLOVER FOCUS` (`0.0.0.0 domain` + `www.domain`), atomic temp-file + rename, one-time backup (`hosts.plover-backup`), `ipconfig /flushdns`. Not elevated → skipped with a clear status (`hosts-needs-admin`). Removed when focus ends, on exit, on Ctrl-C/console close/logoff, on panic, and by `--unblock`; a stale block from a hard kill is removed on next start. |
| Process freeze (opt-in) | `src/suspend.rs` | `--suspend-blocked`: `NtSuspendProcess` on the blocked app. `SuspendGuard` resumes on focus end and Drop; a process-wide registry is drained by the Ctrl-C handler and panic hook; PIDs are journaled to `%LOCALAPPDATA%\Plover\suspended.json` and resumed on next start or by `--unblock` after a hard kill. Never suspends itself or PIDs ≤ 4. |
| Buddy pill | `src/buddy_window.rs`, `src/buddy.rs` | Per-pixel-alpha layered window (`WS_EX_TOPMOST \| WS_EX_TOOLWINDOW \| WS_EX_NOACTIVATE`), the egg-bodied bird ported shape-for-shape from `extension/src/ui/components/Buddy.tsx` with all six states, plus countdown. Drag anywhere, snaps to the nearest corner. Click = quick status menu, double-click = toggle focus. |
| Tray | `src/tray.rs` | Buddy icon. Menu: start focus (Block all / Blocklist, 25 min), switch mode, end focus, open hub dashboard, quit (quit always clears hosts and resumes processes). Survives an Explorer restart. Hotkey **Ctrl+Alt+P** toggles a 25-min Block-all focus. |
| Screen context | `src/context.rs` | Background thread: process, title, and the browser URL host via UI Automation (Chrome/Edge/Brave/Firefox address bar), falling back to a domain parsed from the title. Published as `screenContext` with `source: "win32-uia"`. Optional GDI frame grab (`--capture`) that can POST to an `/api/infer-screen` endpoint. |

## Run it

```powershell
cd native\windows
cargo build --release
.\target\release\plover-windows.exe --hub http://100.97.174.73:47821
```

Hub URL: `--hub` > `$env:PLOVER_SYNC_HUB` > `http://100.97.174.73:47821`. Token: `$env:PLOVER_SYNC_TOKEN`.

| Command | What it does |
|---|---|
| *(no flags)* | Daemon: tray + buddy + shield + enforcement. |
| `--focus-all 25 [--task "…"]` | Start a 25-min Block-ALL focus on every device, then run the daemon. |
| `--end-focus` | End focus on every device and exit. |
| `--unblock` | Emergency local cleanup (hosts block, suspended apps), then exit. |
| `--probe-context [--count N]` | Print the foreground screen context JSON. |
| `--capture out.bmp [--infer-endpoint URL]` | Grab a downscaled frame; optionally POST it for vision inference. |
| `--render-preview DIR` | Render the shield, the pill and all six buddy states to PNG (works without a desktop). |
| `--self-test` | Built-in checks: engine, hosts (temp file), suspend/resume of a child, hub reachability. |
| `--headless` | No windows; sync + hosts + suspend only. |
| `--suspend-blocked` | Also freeze blocked apps. |
| `--no-hosts` / `--hosts-file PATH` | Turn the hosts layer off / point it at another file (tests). |
| `--status-file PATH` | Write live status JSON (focus, link, shield, hosts domains, suspended PIDs). |
| `--run-for SECONDS` | Exit cleanly after N seconds (tests). |

The hosts layer needs an elevated process. Without it everything else still
works and the device reports `blockingCapability: "win32-shield+hosts-needs-admin"`.

### Interactive desktop vs Session 0

The shield, pill, tray and foreground watcher need the logged-in user's desktop.
A shell reached over SSH, a service, or a background agent runs in **Session 0**:
windows are created but invisible, and there is no foreground window, so nothing
gets shielded. Use the helper, which launches directly when it is already in an
interactive session and otherwise hands off to the logged-in user through a
one-shot scheduled task:

```powershell
.\scripts\run-interactive.ps1 -Hub http://100.97.174.73:47821          # normal
.\scripts\run-interactive.ps1 -Elevated -SuspendBlocked -FocusAll 25     # all layers
.\scripts\run-interactive.ps1 -Stop                                      # stop + --unblock
```

That is why the UI is tested separately from the session: the paint code is
exercised offscreen by `--render-preview`, and the daemon's sync + enforcement
loop is tested end to end (in both `--headless` and GUI mode) against the real
hub with a temp hosts file.

## Tests

```powershell
cargo test            # needs node on PATH for tests/hub_e2e.rs (skips otherwise)
```

| Suite | Covers |
|---|---|
| `tests/protocol.rs` | FocusSyncState JSON vs `shared/sync-protocol/focus-sync-state.schema.json` (required keys, enums incl. `windows` / `win32-uia`), heartbeat body, `normalizeDomain` parity, local patch semantics, SSE parser, chunked decoding. |
| `tests/blocker.rs` | `all` + allowlist (name/path/alias, case), `blocklist` (URL/title/app name, lookalikes), system exemptions, peeks and expiry, hosts domain set. |
| `tests/hosts.rs` | Idempotent add/update/remove on temp files, CRLF/LF preservation, injection rejected, backup, Drop cleanup during a panic, stale-block recovery, not-elevated → skipped, Enforcer cleanup; asserts the real system hosts file is byte-identical before/after. |
| `tests/suspend.rs` | Real `ping` child: suspended → output stops; guard Drop → output resumes; emergency resume; journal recovery after a simulated hard kill; refuses self/system PIDs. |
| `tests/sync_mock.rs` | In-process mock hub: SSE stream drop → fallback poll → reconnect → Live; remote change via SSE; PATCH; heartbeat body; offline toggle flushed when the hub appears. |
| `tests/hub_e2e.rs` | Real `node services/sync-hub/server.mjs` (with a token): client auth/GET/PATCH/heartbeat/SSE, and the built `plover-windows.exe` (headless and GUI) connecting, heartbeating as `windows`, arming on `focusActive: true` (temp hosts file gets the block), clearing on `false`, and removing the block on exit while focus is still on. |

`tests/support/start-hub.mjs` imports `createSyncHub` directly because
`server.mjs`'s own entrypoint check (`import.meta.url === file://argv[1]`)
doesn't match Windows paths, so `node server.mjs` alone doesn't start it on Windows.

## Known limits (prototype)

- HTTP only (no TLS) — fine on the tailnet; put the hub behind HTTPS for anything else.
- The hosts layer doesn't kill open connections or bypass DoH-only browsers; the shield is the primary layer.
- Browser URL via UI Automation is best effort (first Edit control in the window); titles are the fallback.
- A shielded app can still play audio unless `--suspend-blocked` is on.
