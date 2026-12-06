import CoreImage
import PloverCore
import ReplayKit
import UIKit

/// Broadcast upload extension (~50 MB cap): drops audio, OCRs one downscaled frame every 6 s, and publishes
/// the text summary to the App Group and the hub. Nothing but text leaves the device.
final class SampleHandler: RPBroadcastSampleHandler {
    private let interval: TimeInterval = 6
    private lazy var ciContext = CIContext(options: [.cacheIntermediates: false, .useSoftwareRenderer: false])
    private var lastCapture: TimeInterval = 0
    private var appBundleId: String?
    private let store = SharedAppGroupStore.shared

    override func broadcastAnnotated(withApplicationInfo applicationInfo: [AnyHashable: Any]) {
        appBundleId = applicationInfo[RPApplicationInfoBundleIdentifierKey] as? String
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
        guard sampleBufferType == .video else { return }
        let now = ProcessInfo.processInfo.systemUptime
        guard now - lastCapture >= interval, let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        lastCapture = now

        let context: LatestBroadcastContext? = autoreleasepool {
            guard let image = ScreenContextExtractor.cgImage(from: pixels, context: ciContext) else { return nil }
            let ocr = ScreenContextExtractor.extractOCR(from: image)
            let summary = ScreenContextExtractor.summarizeLocally(ocrText: ocr, appName: appBundleId, windowTitle: nil).summary
            return LatestBroadcastContext(capturedAt: Date().epochMillis, ocrSnippet: ocr, appBundleId: appBundleId, summary: summary, source: .replaykitOCR)
        }
        guard let context else { return }
        store.latestBroadcastContext = context
        DarwinNotificationBridge.post(.broadcastContext)
        if let config = store.hubConfig {
            let platform: DevicePlatform = UIDevice.current.userInterfaceIdiom == .pad ? .ipados : .ios
            LocalHubTransport(config: config).sendHeartbeatDetached(
                deviceId: config.deviceId, HeartbeatPayload(platform: platform, screenContext: context.screenContext)
            )
        }
    }
}
