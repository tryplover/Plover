import AVFoundation
import AVKit
import PloverCore
import SwiftUI
import UIKit

/// Dev prototype: renders the buddy + countdown into a sample-buffer layer so Picture in Picture can float it
/// over other apps during focus (and keep this process alive for background sync).
@MainActor
final class PiPBuddyController: NSObject, ObservableObject {
    @Published var enabled = false { didSet { enabled ? begin() : end() } }
    @Published private(set) var isActive = false
    @Published private(set) var note: String?

    let displayLayer = AVSampleBufferDisplayLayer()
    private var pip: AVPictureInPictureController?
    private var timer: Timer?
    private var state: FocusSyncState?
    private var pool: CVPixelBufferPool?
    private var format: CMVideoFormatDescription?
    private let size = CGSize(width: 480, height: 270)
    private let started = Date()

    override init() {
        super.init()
        displayLayer.videoGravity = .resizeAspect
        renderFrame()
    }

    func update(state: FocusSyncState?) {
        self.state = state
    }

    private func begin() {
        guard AVPictureInPictureController.isPictureInPictureSupported() else {
            note = "Picture in Picture isn't supported on this device"
            enabled = false
            return
        }
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
        try? AVAudioSession.sharedInstance().setActive(true)
        let source = AVPictureInPictureController.ContentSource(sampleBufferDisplayLayer: displayLayer, playbackDelegate: self)
        let controller = AVPictureInPictureController(contentSource: source)
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        controller.delegate = self
        pip = controller
        timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.renderFrame() }
        }
        note = "Leave the app to float the buddy, or tap Start"
    }

    func startNow() {
        pip?.startPictureInPicture()
    }

    private func end() {
        pip?.stopPictureInPicture()
        pip = nil
        timer?.invalidate()
        timer = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func renderFrame() {
        guard let buffer = makePixelBuffer() else { return }
        CVPixelBufferLockBaseAddress(buffer, [])
        if let ctx = CGContext(
            data: CVPixelBufferGetBaseAddress(buffer), width: Int(size.width), height: Int(size.height), bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(buffer), space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) {
            draw(in: ctx)
        }
        CVPixelBufferUnlockBaseAddress(buffer, [])
        enqueue(buffer)
    }

    private func draw(in ctx: CGContext) {
        // Pixel buffers are y-up; flip once so UIKit text and the bird both draw y-down.
        ctx.translateBy(x: 0, y: size.height)
        ctx.scaleBy(x: 1, y: -1)
        ctx.setFillColor(UIColor(PloverTokens.cream).cgColor)
        ctx.fill(CGRect(origin: .zero, size: size))
        let live = state?.isFocusLive() == true
        let elapsed = Date().timeIntervalSince(started)
        PloverBirdRenderer.draw(in: ctx, rect: CGRect(x: 24, y: 24, width: 200, height: 222),
                                state: live ? .focus : .idle, time: elapsed)
        UIGraphicsPushContext(ctx)
        let ink = UIColor(red: 0x2F / 255, green: 0x42 / 255, blue: 0x36 / 255, alpha: 1)
        let countdown = state?.remainingSeconds().map(formatCountdown) ?? "Idle"
        let pill = CGRect(x: 248, y: 92, width: 208, height: 64)
        UIColor(red: 0x5E / 255, green: 0x7F / 255, blue: 0x6B / 255, alpha: 1).setFill()
        UIBezierPath(roundedRect: pill, cornerRadius: 32).fill()
        (countdown as NSString).draw(
            in: pill.insetBy(dx: 0, dy: 12),
            withAttributes: [.font: UIFont.monospacedDigitSystemFont(ofSize: 34, weight: .semibold),
                             .foregroundColor: UIColor(PloverTokens.cream), .paragraphStyle: centered]
        )
        let task = live ? (state?.taskTitle ?? "Focus") : "Plover is resting"
        (task as NSString).draw(
            in: CGRect(x: 248, y: 168, width: 208, height: 48),
            withAttributes: [.font: UIFont.systemFont(ofSize: 18, weight: .medium), .foregroundColor: ink, .paragraphStyle: centered]
        )
        UIGraphicsPopContext()
    }

    private var centered: NSParagraphStyle {
        let style = NSMutableParagraphStyle()
        style.alignment = .center
        style.lineBreakMode = .byTruncatingTail
        return style
    }

    private func makePixelBuffer() -> CVPixelBuffer? {
        if pool == nil {
            let attrs: [String: Any] = [
                kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
                kCVPixelBufferWidthKey as String: Int(size.width), kCVPixelBufferHeightKey as String: Int(size.height),
                kCVPixelBufferIOSurfacePropertiesKey as String: [:],
            ]
            CVPixelBufferPoolCreate(nil, nil, attrs as CFDictionary, &pool)
        }
        var buffer: CVPixelBuffer?
        guard let pool, CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer) == kCVReturnSuccess else { return nil }
        return buffer
    }

    private func enqueue(_ buffer: CVPixelBuffer) {
        if format == nil {
            CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: buffer, formatDescriptionOut: &format)
        }
        guard let format else { return }
        var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: CMClockGetTime(CMClockGetHostTimeClock()), decodeTimeStamp: .invalid)
        var sample: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: buffer, formatDescription: format, sampleTiming: &timing, sampleBufferOut: &sample)
        guard let sample else { return }
        if let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: true) as? [NSMutableDictionary] {
            attachments.first?[kCMSampleAttachmentKey_DisplayImmediately] = true
        }
        let renderer = displayLayer.sampleBufferRenderer
        if renderer.status == .failed { renderer.flush() }
        renderer.enqueue(sample)
    }
}

extension PiPBuddyController: AVPictureInPictureSampleBufferPlaybackDelegate {
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, setPlaying playing: Bool) {}
    nonisolated func pictureInPictureControllerTimeRangeForPlayback(_ c: AVPictureInPictureController) -> CMTimeRange {
        CMTimeRange(start: .negativeInfinity, duration: .positiveInfinity) // live: no scrubber
    }
    nonisolated func pictureInPictureControllerIsPlaybackPaused(_ c: AVPictureInPictureController) -> Bool { false }
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, didTransitionToRenderSize newRenderSize: CMVideoDimensions) {}
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, skipByInterval skipInterval: CMTime, completion: @escaping () -> Void) {
        completion()
    }
}

extension PiPBuddyController: AVPictureInPictureControllerDelegate {
    nonisolated func pictureInPictureControllerDidStartPictureInPicture(_ c: AVPictureInPictureController) {
        Task { @MainActor in self.isActive = true }
    }
    nonisolated func pictureInPictureControllerDidStopPictureInPicture(_ c: AVPictureInPictureController) {
        Task { @MainActor in self.isActive = false }
    }
}

/// Hosts the sample-buffer layer; PiP requires it to be in the window hierarchy.
struct PiPPreview: UIViewRepresentable {
    let layer: AVSampleBufferDisplayLayer

    func makeUIView(context: Context) -> LayerView {
        let view = LayerView()
        view.layer.addSublayer(layer)
        return view
    }

    func updateUIView(_ view: LayerView, context: Context) {}

    final class LayerView: UIView {
        override func layoutSubviews() {
            super.layoutSubviews()
            layer.sublayers?.forEach { $0.frame = bounds }
        }
    }
}
