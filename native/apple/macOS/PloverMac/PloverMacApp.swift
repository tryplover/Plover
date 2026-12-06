import AVFoundation
import Combine
import PloverCore
import SwiftUI

@main
struct PloverMacApp: App {
    @StateObject private var model = MacAppModel()

    var body: some Scene {
        MenuBarExtra("Plover", systemImage: "bird") {
            CompactFocusView(sync: model.sync)
                .frame(width: 300)
        }
        .menuBarExtraStyle(.window)

        Window("Plover", id: "dashboard") {
            DashboardView()
                .environmentObject(model)
                .frame(minWidth: 720, minHeight: 560)
        }
    }
}

@MainActor
final class MacAppModel: ObservableObject {
    let sync = SyncController(platform: .macos, deviceName: Host.current().localizedName ?? "Mac", blockingCapability: "workspace-shield")
    let blocker: MacScreenTimeBlocker
    let context = MacScreenContextMonitor()
    let clipboard: MacClipboardSync
    let drops: MacDropManager
    private var floating: FloatingBuddyPanel?
    private var cancellables: Set<AnyCancellable> = []

    // USB iPad capture
    @Published var usbEnabled = false { didSet { usbEnabled ? startUSB() : stopUSB() } }
    @Published var usbDeviceId = UserDefaults.standard.string(forKey: "usbDeviceId") ?? "ipad-usb" {
        didSet { UserDefaults.standard.set(usbDeviceId, forKey: "usbDeviceId") }
    }
    @Published private(set) var usbStatus = "Off"
    @Published private(set) var usbLatest: ScreenContext?
    private var bridge: IPadUSBCaptureBridge?

    init() {
        blocker = MacScreenTimeBlocker(sync: sync)
        clipboard = MacClipboardSync(sync: sync)
        drops = MacDropManager(sync: sync)
        sync.$state.sink { [weak self] state in
            self?.blocker.update(state: state)
            self?.sync.shieldActive = state?.isFocusLive() == true
        }
        .store(in: &cancellables)
        context.onContext = { [weak self] ctx in self?.sync.screenContext = ctx }
        sync.start()
        blocker.start()
        context.start()
        clipboard.start()
        floating = FloatingBuddyPanel(sync: sync, drops: drops)
    }

    private func startUSB() {
        usbStatus = "Looking for a USB iPad…"
        Task {
            guard await AVCaptureDevice.requestAccess(for: .video) else {
                usbStatus = "Camera access denied (System Settings → Privacy → Camera)"
                return
            }
            IPadUSBCaptureBridge.enableScreenCaptureDevices()
            guard usbEnabled, let device = await IPadUSBCaptureBridge.waitForDevices().first else {
                usbStatus = "No iPad found — plug it in, unlock it and tap Trust"
                usbEnabled = false
                return
            }
            let hub = HubConfig(url: sync.config.url, token: sync.config.token, deviceId: usbDeviceId, deviceName: device.localizedName)
            let bridge = IPadUSBCaptureBridge(options: .init(hub: hub))
            bridge.onContext = { ctx in Task { @MainActor [weak self] in self?.usbLatest = ctx } }
            do {
                try bridge.start(device: device)
                self.bridge = bridge
                usbStatus = "Capturing \(device.localizedName) every 6 s → \(usbDeviceId)"
            } catch {
                usbStatus = "Couldn't open \(device.localizedName): \(error.localizedDescription)"
                usbEnabled = false
            }
        }
    }

    private func stopUSB() {
        bridge?.stop()
        bridge = nil
        usbStatus = "Off"
    }
}
