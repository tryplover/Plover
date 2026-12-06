#if os(macOS)
import AVFoundation
import CoreImage
import CoreMediaIO
import Foundation

/// Reads an iPad/iPhone screen over USB (the same CoreMediaIO path QuickTime uses), OCRs a frame every
/// `interval` seconds and publishes it to the hub as that device's screen context.
public final class IPadUSBCaptureBridge: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, @unchecked Sendable {
    public struct Options: Sendable {
        public var hub: HubConfig
        public var platform: DevicePlatform
        public var interval: TimeInterval
        public var once: Bool

        public init(hub: HubConfig, platform: DevicePlatform = .ipados, interval: TimeInterval = 6, once: Bool = false) {
            self.hub = hub
            self.platform = platform
            self.interval = interval
            self.once = once
        }
    }

    public enum CaptureError: Error { case cannotAttach }

    public var onContext: (@Sendable (ScreenContext) -> Void)?
    public var onFinish: (@Sendable () -> Void)?

    private let options: Options
    private let queue = DispatchQueue(label: "com.jeffguo.plover.usb-capture")
    private let ciContext = CIContext(options: [.cacheIntermediates: false])
    private var session: AVCaptureSession?
    private var lastCapture: TimeInterval = 0
    private var busy = false

    public init(options: Options) {
        self.options = options
    }

    /// Opt this process in to seeing iOS screens as capture devices. Returns (wired, wireless) OSStatus.
    @discardableResult
    public static func enableScreenCaptureDevices(wireless: Bool = true) -> (OSStatus, OSStatus?) {
        func allow(_ selector: Int) -> OSStatus {
            var address = CMIOObjectPropertyAddress(
                mSelector: CMIOObjectPropertySelector(selector),
                mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeGlobal),
                mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementMain)
            )
            var on: UInt32 = 1
            return CMIOObjectSetPropertyData(
                CMIOObjectID(kCMIOObjectSystemObject), &address, 0, nil, UInt32(MemoryLayout<UInt32>.size), &on
            )
        }
        return (allow(kCMIOHardwarePropertyAllowScreenCaptureDevices),
                wireless ? allow(kCMIOHardwarePropertyAllowWirelessScreenCaptureDevices) : nil)
    }

    public static func captureDevices() -> [AVCaptureDevice] {
        AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .muxed, position: .unspecified).devices
    }

    /// iOS devices show up a second or two after `enableScreenCaptureDevices`, so poll briefly.
    public static func waitForDevices(timeout: TimeInterval = 5) async -> [AVCaptureDevice] {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            let devices = captureDevices()
            if !devices.isEmpty { return devices }
            try? await Task.sleep(nanoseconds: 300_000_000)
        }
        return captureDevices()
    }

    public func start(device: AVCaptureDevice) throws {
        let session = AVCaptureSession()
        let input = try AVCaptureDeviceInput(device: device)
        guard session.canAddInput(input) else { throw CaptureError.cannotAttach }
        session.addInput(input)
        let output = AVCaptureVideoDataOutput()
        output.alwaysDiscardsLateVideoFrames = true
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        output.setSampleBufferDelegate(self, queue: queue)
        guard session.canAddOutput(output) else { throw CaptureError.cannotAttach }
        session.addOutput(output)
        self.session = session
        lastCapture = 0
        session.startRunning()
    }

    public func stop() {
        session?.stopRunning()
        session = nil
    }

    public func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = ProcessInfo.processInfo.systemUptime
        guard !busy, now - lastCapture >= options.interval, let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        lastCapture = now
        busy = true
        let context: ScreenContext? = autoreleasepool {
            guard let image = ScreenContextExtractor.cgImage(from: pixels, context: ciContext) else { return nil }
            return ScreenContextExtractor.screenContext(from: image, appName: nil, source: .usbCMIOOCR)
        }
        guard let context else { busy = false; return }
        onContext?(context)
        let transport = LocalHubTransport(config: options.hub)
        let payload = HeartbeatPayload(
            name: options.hub.deviceName, platform: options.platform, blockingCapability: "usb-mirror", screenContext: context
        )
        Task { [weak self] in
            try? await transport.sendHeartbeat(deviceId: transport.config.deviceId, payload)
            guard let self else { return }
            self.queue.async {
                self.busy = false
                if self.options.once {
                    self.stop()
                    self.onFinish?()
                }
            }
        }
    }
}
#endif
