import AppIntents
import PloverCore
import UIKit

/// Lets a Shortcuts automation ("When App Is Opened" → Take Screenshot → this) feed Screen Context.
struct CapturePloverScreenContextIntent: AppIntent {
    static let title: LocalizedStringResource = "Capture Plover Screen Context"
    static let description = IntentDescription("Reads the text in a screenshot on device and shares a short summary with your Plover devices.")

    @Parameter(title: "Screenshot", supportedContentTypes: [.image])
    var screenshot: IntentFile?

    @Parameter(title: "App Name")
    var appName: String?

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let store = SharedAppGroupStore.shared
        let ocr = screenshot.flatMap { ScreenContextExtractor.cgImage(from: $0.data) }.map { ScreenContextExtractor.extractOCR(from: $0) } ?? ""
        let local = ScreenContextExtractor.summarizeLocally(ocrText: ocr, appName: appName, windowTitle: nil)
        let context = LatestBroadcastContext(
            capturedAt: Date().epochMillis, ocrSnippet: ocr, appBundleId: appName, summary: local.summary, source: .shortcuts
        )
        store.latestBroadcastContext = context
        DarwinNotificationBridge.post(.broadcastContext)

        let isPad = await UIDevice.current.userInterfaceIdiom == .pad
        let config = store.hubConfigOrCreate(deviceIdPrefix: isPad ? "ipados" : "ios")
        try? await LocalHubTransport(config: config).sendHeartbeat(
            deviceId: config.deviceId, HeartbeatPayload(platform: isPad ? .ipados : .ios, screenContext: context.screenContext)
        )
        return .result(dialog: "Plover saw: \(local.summary)")
    }
}

struct PloverShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: CapturePloverScreenContextIntent(), phrases: ["Capture screen context in \(.applicationName)"],
                    shortTitle: "Screen Context", systemImageName: "text.viewfinder")
    }
}
