import AVFoundation
import Foundation
import PloverCore

let usage = """
usage: PloverIPadBridge [--hub URL] [--token T] [--device-id ID] [--name NAME] [--interval SECONDS] [--once]
       PloverIPadBridge --list-devices

Captures a USB-connected iPad/iPhone screen via CoreMediaIO, OCRs one frame every --interval seconds on this
Mac, and publishes the summary to the Plover sync hub as `usb-cmio-ocr` screen context.
"""

var activeBridge: IPadUSBCaptureBridge?
var options: [String: String] = [:]
var flags: Set<String> = []
var args = CommandLine.arguments.dropFirst()
while let arg = args.popFirst() {
    switch arg {
    case "--once", "--list-devices", "--help", "-h": flags.insert(arg)
    case "--hub", "--token", "--device-id", "--name", "--interval":
        guard let value = args.popFirst() else { print(usage); exit(2) }
        options[arg] = value
    default:
        print("unknown argument: \(arg)\n\n\(usage)")
        exit(2)
    }
}
if flags.contains("--help") || flags.contains("-h") { print(usage); exit(0) }

let (wired, wireless) = IPadUSBCaptureBridge.enableScreenCaptureDevices()
print("CoreMediaIO allow screen capture devices: wired=\(wired) wireless=\(wireless.map(String.init) ?? "-") (0 = ok)")

Task {
    let devices = await IPadUSBCaptureBridge.waitForDevices(timeout: flags.contains("--list-devices") ? 3 : 8)
    if flags.contains("--list-devices") {
        if devices.isEmpty { print("No iOS screen capture devices. Plug in the iPad, unlock it and tap Trust.") }
        for d in devices { print("- \(d.localizedName)  uniqueID=\(d.uniqueID)  model=\(d.modelID)  type=\(d.deviceType.rawValue)") }
        exit(0)
    }
    guard let device = devices.first else {
        print("No iOS screen capture device found. Plug in the iPad, unlock it and tap Trust.")
        exit(1)
    }
    let authStatus = AVCaptureDevice.authorizationStatus(for: .video)
    if authStatus == .denied || authStatus == .restricted {
        print("Camera access denied for this terminal (System Settings → Privacy & Security → Camera).")
        exit(1)
    }
    if authStatus == .notDetermined {
        let granted: Bool? = await withTaskGroup(of: Bool?.self) { group in
            group.addTask { await AVCaptureDevice.requestAccess(for: .video) }
            group.addTask {
                try? await Task.sleep(for: .seconds(15))
                return nil
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first
        }
        guard granted == true else {
            if granted == nil {
                print("Timed out waiting for macOS Camera permission prompt. Run interactively in Terminal and allow Camera access.")
            } else {
                print("Camera access denied for this terminal (System Settings → Privacy & Security → Camera).")
            }
            exit(1)
        }
    }
    let hub = HubConfig(
        url: options["--hub"] ?? "http://127.0.0.1:47821", token: options["--token"],
        deviceId: options["--device-id"] ?? "ipad-usb", deviceName: options["--name"] ?? device.localizedName
    )
    let bridge = IPadUSBCaptureBridge(options: .init(
        hub: hub, interval: options["--interval"].flatMap(Double.init) ?? 6, once: flags.contains("--once")
    ))
    bridge.onContext = { ctx in
        print("[\(Date().formatted(date: .omitted, time: .standard))] \(ctx.summary ?? "") | \(ctx.ocrSnippet?.prefix(120).replacingOccurrences(of: "\n", with: " ") ?? "")")
    }
    bridge.onFinish = { exit(0) }
    do {
        try bridge.start(device: device)
        print("Capturing \(device.localizedName) → \(hub.url) as \(hub.deviceId). Ctrl-C to stop.")
    } catch {
        print("Couldn't open \(device.localizedName): \(error)")
        exit(1)
    }
    activeBridge = bridge
}

dispatchMain()
