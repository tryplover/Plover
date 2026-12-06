# Plover native Apple suite (prototype)

iOS/iPadOS 18+ app with 4 Screen Time / ReplayKit extensions, a macOS 14+ menu bar app, and a CLI. They all
talk to `services/sync-hub` using the wire format in `shared/sync-protocol/focus-sync-state.schema.json`.

```
Packages/PloverCore   shared Swift package: models, hub transport (REST + SSE), App Group store,
                      Vision OCR + local summary, BlockingPolicy, bird renderer + tokens, USB capture (macOS)
iOS/PloveriOS         app: focus, Screen Time shields, broadcast picker, Shortcuts intent, PiP corner pill,
                      Live Activity driver, Continuity tab (clipboard, Plover Drop, link handoff)
iOS/PloverLiveActivity            Lock Screen + Dynamic Island Live Activity for a focus session
iOS/PloverShield*     shield look + 2-step "End focus early"
iOS/PloverDeviceActivityMonitor   clears shields at interval end, logs drift thresholds
iOS/PloverBroadcastUpload         ReplayKit: 1 frame / 6 s → OCR → App Group + hub (text only)
macOS/PloverMac       menu bar + dashboard + floating buddy + full-screen shield + USB iPad capture +
                      Continuity (clipboard sync, drop files on the buddy, ~/Downloads/Plover Drop, link handoff)
macOS/PloverIPadBridge  CLI for USB iPad capture
```

## Build

```sh
cd native/apple
(cd Packages/PloverCore && swift test)
xcodegen generate            # Plover.xcodeproj is generated, not committed
xcodebuild -project Plover.xcodeproj -scheme PloverMac -destination 'platform=macOS' build CODE_SIGNING_ALLOWED=NO
xcodebuild -project Plover.xcodeproj -scheme PloveriOS -destination 'generic/platform=iOS' build CODE_SIGNING_ALLOWED=NO
```

USB iPad capture from Terminal (needs Camera permission for the terminal app):

```sh
PloverIPadBridge --list-devices
PloverIPadBridge --hub http://127.0.0.1:47821 --device-id ipad-air-5 --interval 6 [--once]
```

## Gotchas

- Screen Time (FamilyControls, ManagedSettings, DeviceActivity) is iOS-only and doesn't work in the Simulator.
  There the app fakes shields and shows a "SIMULATOR MOCK" label.
- DeviceActivity won't schedule anything under 15 minutes. Shorter sessions end through the hub's timer.
- Builds with no signing get no App Group container, so `SharedAppGroupStore` falls back to suite UserDefaults.
  Extensions only share state on a signed device build with the group entitlement.
- Signed device builds need an Apple ID in Xcode (Settings → Accounts) on the Mac that builds. The App Store
  Connect API key isn't enough: `xcodebuild -allowProvisioningUpdates -authenticationKey*` fails with "Authentication
  failed: bearer token", and the public API can't turn on Family Controls or attach `group.com.jeffguo.plover` to an
  App ID. Without the account you can only sideload a build re-signed without those two entitlements.
- On iOS the hub URL defaults to `http://MacBook-Pro-2.local:47821`, so an iPad on the same Wi-Fi (not on Tailscale)
  finds the hub. The first request waits on the iOS Local Network prompt; until it's allowed the app sits in DNS.
- `PloverIPadBridge` waits forever on the Camera prompt when run from a shell with no GUI app behind it. Run it from
  Terminal once and allow Camera there.
- On macOS the store uses Application Support, not the group container. Opening a group container without
  the entitlement brings up a privacy prompt on macOS 15.
- `URLSession.bytes(for:).lines` skips blank lines, so the SSE reader handles each `data:` line as its own event.
- The PiP corner pill only auto-pops if its sample-buffer layer is in the window when the app backgrounds, so
  `PiPCornerHost` keeps it mounted (bottom-right) whenever focus is live or the pill toggle is on.
- Continuity callbacks (`onRemoteClipboard/File/Handoff`) fire only for live SSE events; items sent while a
  device was offline show up in `state.drops` / `handoffs` lists but aren't auto-downloaded or auto-opened.
- `X-Plover-Sender-Name` must be ASCII (Mac names contain a curly ’), so the transport folds it before upload.
