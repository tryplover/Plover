import AVFoundation
import AVKit
import PloverCore
import SwiftUI
import UIKit

/// Dynamic-Island-shaped corner pill: renders buddy + countdown + task into a sample-buffer layer that Picture in
/// Picture floats over other apps. Armed while focus is live or the user turned the pill on; while armed the host
/// layer stays mounted (see `PiPCornerHost`) so leaving the app pops the pill automatically.
@MainActor
final class PiPBuddyController: NSObject, ObservableObject {
    @Published var enabled = false { didSet { refresh() } }
    @Published private(set) var armed = false
    @Published private(set) var isActive = false
    @Published private(set) var note: String?

    let displayLayer = AVSampleBufferDisplayLayer()
    private var pip: AVPictureInPictureController?
    private var timer: Timer?
    private var state: FocusSyncState?
    private var pool: CVPixelBufferPool?
    private var format: CMVideoFormatDescription?
    private let size = CGSize(width: 720, height: 224) // 360 × 112 pt @2x
    private let started = Date()

    override init() {
        super.init()
        displayLayer.videoGravity = .resizeAspect
        renderFrame()
    }

    func update(state: FocusSyncState?) {
        self.state = state
        refresh()
    }

    private func refresh() {
        let want = enabled || state?.isFocusLive() == true
        guard want != armed else { return }
        armed = want
        want ? begin() : end()
    }

    private func begin() {
        guard AVPictureInPictureController.isPictureInPictureSupported() else {
            note = "Picture in Picture isn't supported on this device"
            return
        }
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
        try? AVAudioSession.sharedInstance().setActive(true)
        let source = AVPictureInPictureController.ContentSource(sampleBufferDisplayLayer: displayLayer, playbackDelegate: self)
        let controller = AVPictureInPictureController(contentSource: source)
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        controller.requiresLinearPlayback = true // no scrubber or skip buttons: it reads as a widget, not a video
        controller.delegate = self
        pip = controller
        timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.renderFrame() }
        }
        note = "Swipe to another app and the pill pops into the corner"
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
        let live = state?.isFocusLive() == true
        let cream = UIColor(PloverTokens.cream)
        ctx.setFillColor(UIColor(red: 0x24 / 255, green: 0x33 / 255, blue: 0x29 / 255, alpha: 1).cgColor) // forest #243329
        ctx.fill(CGRect(origin: .zero, size: size))
        PloverBirdRenderer.draw(in: ctx, rect: CGRect(x: 28, y: 16, width: 175, height: 192),
                                state: live ? .focus : .idle, time: Date().timeIntervalSince(started))
        UIGraphicsPushContext(ctx)
        let countdown = state?.remainingSeconds().map(formatCountdown) ?? "Ready"
        (countdown as NSString).draw(
            in: CGRect(x: 224, y: 30, width: 400, height: 96),
            withAttributes: [.font: UIFont.monospacedDigitSystemFont(ofSize: 80, weight: .semibold), .foregroundColor: cream,
                             .paragraphStyle: leading]
        )
        let task = live ? (state?.taskTitle ?? "Focus") : "Plover is resting"
        (task as NSString).draw(
            in: CGRect(x: 226, y: 134, width: 396, height: 44),
            withAttributes: [.font: UIFont.systemFont(ofSize: 32, weight: .medium), .foregroundColor: UIColor(PloverTokens.sand),
                             .paragraphStyle: leading]
        )
        UIGraphicsPopContext()
        ctx.setFillColor(UIColor(live ? PloverTokens.sage : PloverTokens.amber).cgColor)
        ctx.fillEllipse(in: CGRect(x: 650, y: 94, width: 36, height: 36))
    }

    private var leading: NSParagraphStyle {
        let style = NSMutableParagraphStyle()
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

/// Inline source for PiP: it must sit in the window for the pill to auto-pop when the app goes to the background.
struct PiPCornerHost: View {
    @EnvironmentObject private var pip: PiPBuddyController

    var body: some View {
        if pip.armed {
            PiPPreview(layer: pip.displayLayer)
                .frame(width: 180, height: 56)
                .clipShape(Capsule())
                .shadow(radius: 6, y: 2)
                .onTapGesture { pip.startNow() }
                .accessibilityLabel("Focus pill. Tap to pop it out over other apps.")
                .accessibilityAddTraits(.isButton)
                .padding(.trailing, 16)
                .padding(.bottom, 64)
        }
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
