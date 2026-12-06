# Plover Cross-Platform Prototype — Screen Time Blocking, iPad Screen Context & Continuity

**Branch:** `proto/cross-platform-screentime`  
**Scope:** Multi-platform prototype spanning **macOS, iPadOS, iOS, and Windows**, coordinated by a zero-dependency cross-device **Focus Sync & Continuity Hub** (`services/sync-hub/`).  
*(Existing Chrome MV3 extension in `extension/` and `pnpm-workspace.yaml` were intentionally kept untouched so existing CI stays 100% green.)*

---

## 1. Architecture Overview

```text
                ┌───────────────────────────────────────────────────────┐
                │   Plover Focus & Continuity Hub (Node 22, zero deps)  │
                │   services/sync-hub/server.mjs  (0.0.0.0:47821)       │
                │   REST · SSE (/v1/events) · RFC 6455 WS (/v1/ws)      │
                │   Web Dashboard (/) · Plover Drop (50 MB) · Clipboard │
                └──────┬──────────────────┬──────────────────┬──────────┘
                       │                  │                  │
        ┌──────────────▼───┐    ┌─────────▼─────────┐   ┌────▼──────────────┐
        │   macOS App      │    │  iPadOS / iOS App │   │  Windows App      │
        │  PloverMac       │    │  PloveriOS (+5    │   │  plover-windows   │
        │  (Swift/AppKit)  │    │   App Extensions) │   │  (Rust / Win32)   │
        │                  │    │                   │   │                   │
        │ • Floating Buddy │    │ • Block ALL apps  │   │ • Floating Buddy  │
        │   NSPanel + drop │    │   & web via       │   │   + drag-and-drop │
        │ • Dual-layer     │    │   FamilyControls  │   │ • Foreground hook │
        │   App + Browser  │    │ • Custom Plover   │   │   + Fullscreen    │
        │   Shield Overlay │    │   Shield UI       │   │   Shield Overlay  │
        │ • ScreenCapture  │    │ • Dynamic Island  │   │ • NtSuspendProcess│
        │   + AX Context   │    │   Live Activity   │   │   RAII guard      │
        │ • CoreMediaIO    │    │ • Auto-Pop PiP    │   │ • Atomic hosts    │
        │   USB iPad OCR   │    │   Corner Pill     │   │   domain blocker  │
        │   Bridge         │    │ • ReplayKit OCR   │   │ • Win32 Clipboard │
        │ • NSPasteboard   │    │ • DeviceActivity  │   │   + Plover Drop   │
        │   Universal Clip │    │   drift monitor   │   │   + Link Handoff  │
        └──────────────────┘    └───────────────────┘   └───────────────────┘
```

### Canonical Wire Protocol (`shared/sync-protocol/focus-sync-state.schema.json`)
- **Focus & Screen Time:** `focusActive`, `blockingMode` (`"all"` | `"blocklist"`), `startedAt`, `endsAt`, `taskTitle`, `stepTitle`, `blockedDomains`, `allowlistedApps`, `peeks`
- **Live Device Presence & Screen Context:** `devices[deviceId]` (`platform`, `online`, `shieldActive`, `blockingCapability`, `screenContext: { app, title, urlHost, ocrSnippet, summary, source, confidence, capturedAt }`)
- **Plover Continuity:** `clipboard`, `recentClips`, `drops` (SHA-256 verified file transfers up to 50 MB), `handoffs` (validated `http://`/`https://` URLs)
- **Swappable Transport:** Every client uses a clean `SyncTransport` abstraction (`LocalHubTransport` over LAN/Tailscale today; drop-in swap for Supabase Realtime / `plover-server` later).

---

## 2. iPad Screen Context — Frontier Research Verdict

Verified directly against **Xcode 26.3 (`iPhoneOS26.2.sdk` / `MacOSX26.2.sdk`)** headers and tested on hardware (**iPad Air 5th gen, iPadOS 18.7.8**):

| Route | How It Works | User Friction | App Store Reality | Implemented in Prototype? |
|---|---|---|---|---|
| **1. ReplayKit Broadcast Upload + On-Device Vision OCR** | `RPBroadcastUploadExtension` (`PloverBroadcastUpload`) receives system-wide video frames across app switches, throttles to 1 frame/6s, downscales to ≤1024 px inside `autoreleasepool` (staying safely under the ~50 MB extension cap), runs `VNRecognizeTextRequest` (`.fast`), writes to App Group, and POSTs to Sync Hub | 1 tap on `RPSystemBroadcastPickerView` per session (red indicator visible) | Public API (needs clear user consent copy) | ✅ Built (`PloverBroadcastUpload` + `BroadcastPickerButton`) |
| **2. Mac CoreMediaIO USB Capture Bridge** | `CMIOObjectSetPropertyData(kCMIOHardwarePropertyAllowScreenCaptureDevices = 1)` exposes a USB-connected trusted iPad as an `AVCaptureDevice` (`.external`, `.muxed`) — same path QuickTime uses. Mac runs Vision OCR + optional `/api/infer-screen` | **Zero taps on iPad** once trusted & unlocked; 1-time Camera allow on Mac | Companion desktop tool | ✅ Built & verified device detection (`PloverIPadBridge` + `PloverMac`) |
| **3. `DeviceActivityMonitor` Drift Signal** | `DeviceActivityEvent` threshold callbacks (2/5/10 min) on distracting categories/apps write drift signals to App Group | Zero taps after Screen Time auth | 100% App Store safe (requires Family Controls Distribution approval) | ✅ Built (`PloverDeviceActivityMonitor`) |
| **4. Shortcuts "When App Is Opened" AppIntent** | Personal automation triggers `CapturePloverScreenContextIntent` passing optional `IntentFile` screenshot + app name | User creates automation once in Shortcuts app | 100% App Store safe | ✅ Built (`PloverScreenContextIntent`) |
| **Confirmed Dead Ends** | `ScreenCaptureKit` (absent on iOS/iPadOS), `ScreenTime.framework` (`STWebHistory` only covers your own webviews), `DeviceActivityReport` (sandboxed UI cannot exfiltrate app names), `xcrun devicectl` screenshot (no such subcommand) | — | — | Confirmed against SDK |

---

## 3. Cross-Platform Screen Time Blocking

| Platform | Block ALL Screen Time Mode | Blocklist Mode | Custom Plover Shield UI |
|---|---|---|---|
| **iPadOS & iOS** (`native/apple/iOS/`) | `ManagedSettingsStore(named: .ploverFocus)` sets `shield.applicationCategories = .all(except: allowlist)` + `shield.webDomainCategories = .all(except: allowlist)` | Local `FamilyActivityPicker` tokens + synced `blockedDomains` via `webContent.blockedByFilter = .specific(...)` (up to 50 domains) | `PloverShieldConfig` + `PloverShieldAction` render Plover's `nudging` bird, task + countdown, `"Back to work"`, and 2-step `"End focus early"` |
| **macOS** (`native/apple/macOS/`) | *(SDK verified: `FamilyControls`/`ManagedSettings` are `@available(macOS, unavailable)`.)* Uses `NSWorkspace.didActivateApplicationNotification` + 1s reconciler blocking every non-essential/non-allowlisted app | Blocks listed apps + active browser tab domain check (Safari/Chrome/Arc/Brave) | Per-display `.screenSaver`-level borderless `NSPanel` overlay with `nudging` buddy, `"Back to work"` (`hide()`), 5m Peek, and 2-step `"End focus early"` |
| **Windows** (`native/windows/`) | `SetWinEventHook(EVENT_SYSTEM_FOREGROUND)` + 500ms reconciler blocking all non-system/non-allowlisted EXEs + optional `--suspend-blocked` (`NtSuspendProcess` RAII guard) | App/window-title/URL matching + atomic elevated `C:\Windows\System32\drivers\etc\hosts` block (`# BEGIN PLOVER FOCUS`) with crash-safe Drop cleanup | Per-monitor `WS_EX_TOPMOST` borderless Win32 Shield painted in Plover palette + `nudging` bird + `"Back to work"` + 2-step `"End focus early"` |

---

## 4. Dynamic Island, iPad Corner Pill & Continuity

- **Dynamic Island & Lock Screen (`PloverLiveActivity` WidgetKit extension):** Native `ActivityKit` Live Activity showing the Plover buddy face (`compactLeading`), live `timerInterval` countdown (`compactTrailing`), expanded task + shielded device count, and Lock Screen banner on iPhone & iPad.
- **iPad / iPhone Floating Corner Overlay (`PiPBuddyController`):** `AVPictureInPictureController` + `AVSampleBufferDisplayLayer` rendering a `720×224` Dynamic-Island-proportioned Plover mini-player pill with `canStartPictureInPictureAutomaticallyFromInline = true` and `requiresLinearPlayback = true`, so swiping out of Plover during Focus pops a draggable corner buddy pill over every iPad app.
- **Plover Continuity (Mac ↔ Windows ↔ iPad ↔ iPhone):**
  - **Universal Clipboard:** `NSPasteboard` (macOS) ↔ Win32 `WM_CLIPBOARDUPDATE` / `CF_UNICODETEXT` (Windows) ↔ SwiftUI `PasteButton` / `UIPasteboard` (iPad/iPhone), with SHA-256 loop suppression and automatic skipping of password-manager private/concealed clipboard items.
  - **Plover Drop (Cross-OS AirDrop):** Drag files directly onto the floating Plover buddy on **macOS** or **Windows** (or pick via `.fileImporter` / `PhotosPicker` on iPad/iPhone); remote devices auto-download SHA-256-verified files into `Downloads/Plover Drop/` with safe filename sanitization and QuickLook/Share on iPad/iPhone.
  - **Link Handoff:** Send validated `http://`/`https://` URLs directly to any device or all devices; rejects `file://`, `javascript:`, `cmd.exe`, and UNC paths.
  - **Zero-Install Web Fallback:** Open `http://<hub-host>:47821/` in any browser (including Surface or iPhone Safari) to lock in devices, view live screen context, sync clips, and drop/download files.

---

## 5. Quickstart (When You Return)

### Hub (already running on MacBook Pro `:47821`)
```bash
node services/sync-hub/server.mjs
# Dashboard: http://MacBook-Pro-2.local:47821 or http://100.97.174.73:47821
```

### Apple Suite (macOS + iPadOS + iOS + USB Bridge)
```bash
cd native/apple
xcodegen generate
# 1) Sign into Xcode -> Settings -> Accounts (Team G9A9RKQAH4) once to unlock FamilyControls + App Group on physical iPad/iPhone
# 2) Build & install full signed iPad/iPhone build:
xcodebuild -project Plover.xcodeproj -scheme PloveriOS -destination 'id=00008103-001E70AC0C6A201E' -derivedDataPath DerivedData -allowProvisioningUpdates build
xcrun devicectl device install app --device D77F3489-0A52-5C85-B395-A6080C662255 DerivedData/Build/Products/Debug-iphoneos/Plover.app
# 3) Run macOS app:
open DerivedData/Build/Products/Debug/Plover.app
# 4) Run USB iPad screen context bridge (allow Camera once in Terminal):
DerivedData/Build/Products/Debug/PloverIPadBridge --hub http://127.0.0.1:47821 --device-id ipad-air-5
```

### Windows (Dell / Surface)
```powershell
cd C:\Users\jeffd\projects\Plover\native\windows
cargo build --release
# From an interactive desktop session (or via scheduled task helper):
.\scripts\run-interactive.ps1 -Elevated -HubUrl http://100.97.174.73:47821
```
