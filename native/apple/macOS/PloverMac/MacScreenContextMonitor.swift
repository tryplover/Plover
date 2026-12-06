import AppKit
import ApplicationServices
import PloverCore
import ScreenCaptureKit

/// Frontmost app + window title every 10 s; optionally a ScreenCaptureKit frame → on-device OCR
/// (and, if opted in, a plover-server summary).
@MainActor
final class MacScreenContextMonitor: ObservableObject {
    @Published var ocrEnabled = UserDefaults.standard.bool(forKey: "ocrEnabled") {
        didSet {
            UserDefaults.standard.set(ocrEnabled, forKey: "ocrEnabled")
            if ocrEnabled, !CGPreflightScreenCaptureAccess() { CGRequestScreenCaptureAccess() }
        }
    }
    @Published var cloudVisionEnabled = UserDefaults.standard.bool(forKey: "cloudVisionEnabled") {
        didSet { UserDefaults.standard.set(cloudVisionEnabled, forKey: "cloudVisionEnabled") }
    }
    @Published var visionToken = UserDefaults.standard.string(forKey: "visionToken") ?? "" {
        didSet { UserDefaults.standard.set(visionToken, forKey: "visionToken") }
    }
    @Published private(set) var latest: ScreenContext?
    @Published private(set) var accessibilityTrusted = AXIsProcessTrusted()

    var onContext: ((ScreenContext) -> Void)?
    private var timer: Timer?

    func start() {
        timer = Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.capture() }
        }
        Task { await capture() }
    }

    func requestAccessibility() {
        let options = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
        accessibilityTrusted = AXIsProcessTrustedWithOptions(options)
    }

    private func capture() async {
        accessibilityTrusted = AXIsProcessTrusted()
        guard let app = NSWorkspace.shared.frontmostApplication else { return }
        let name = app.localizedName ?? app.bundleIdentifier ?? "Unknown"
        let title = accessibilityTrusted ? Self.windowTitle(pid: app.processIdentifier) : nil

        var context: ScreenContext
        if ocrEnabled, CGPreflightScreenCaptureAccess(), let image = try? await Self.screenshot() {
            context = await Task.detached {
                ScreenContextExtractor.screenContext(from: image, appName: name, windowTitle: title, source: .screencapturekit)
            }.value
            if cloudVisionEnabled, !visionToken.isEmpty,
               let summary = try? await PloverVisionClient(token: visionToken).inferScreen(image, windowContext: [name, title].compactMap { $0 }.joined(separator: " — ")) {
                context.summary = summary
                context.source = .geminiVision
            }
        } else {
            let summary = ScreenContextExtractor.summarizeLocally(ocrText: "", appName: name, windowTitle: title).summary
            context = ScreenContext(app: name, title: title, summary: summary, source: .axWorkspace)
        }
        // Only publish real changes: every publish bumps the hub revision and fans out to all devices.
        guard context.app != latest?.app || context.title != latest?.title || context.summary != latest?.summary else { return }
        latest = context
        onContext?(context)
    }

    private static func windowTitle(pid: pid_t) -> String? {
        let app = AXUIElementCreateApplication(pid)
        var window: CFTypeRef?
        guard AXUIElementCopyAttributeValue(app, kAXFocusedWindowAttribute as CFString, &window) == .success, let window else { return nil }
        var title: CFTypeRef?
        AXUIElementCopyAttributeValue(window as! AXUIElement, kAXTitleAttribute as CFString, &title)
        return (title as? String).flatMap { $0.isEmpty ? nil : $0 }
    }

    private static func screenshot() async throws -> CGImage? {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        guard let display = content.displays.first else { return nil }
        let config = SCStreamConfiguration()
        let scale = min(1, 1024 / Double(max(display.width, display.height)))
        config.width = Int(Double(display.width) * scale)
        config.height = Int(Double(display.height) * scale)
        config.showsCursor = false
        return try await SCScreenshotManager.captureImage(contentFilter: SCContentFilter(display: display, excludingWindows: []), configuration: config)
    }
}
