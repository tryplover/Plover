import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

public struct LocalScreenSummary: Equatable, Sendable {
    public var summary: String
    public var heading: String?
    public var keywords: [String]
    public var isDistracting: Bool
    public var matchedDistraction: String?
}

/// On-device screen understanding: Vision OCR + a heuristic summary, no network needed.
public enum ScreenContextExtractor {
    static let distractions = [
        "youtube", "reddit", "tiktok", "instagram", "twitter", "x.com", "facebook", "netflix", "twitch",
        "hulu", "disney+", "primevideo", "9gag", "tumblr", "pinterest", "snapchat", "threads",
    ]
    static let workSignals = [
        "xcode", "terminal", "iterm", "visual studio", "vscode", "cursor", "github", "pull request",
        "leetcode", "docs", "notion", "figma", "linear", "jira", "google docs", "sheets", "overleaf",
        "func ", "import ", "const ", "class ", "def ", "error:", "build succeeded",
    ]
    static let stopwords: Set<String> = [
        "this", "that", "with", "from", "have", "your", "will", "what", "when", "they", "them", "were",
        "been", "more", "about", "there", "their", "which", "would", "could", "should", "into", "just",
        "like", "only", "also", "than", "then", "some", "here", "over", "after", "most", "very",
    ]

    /// Fast, low-memory OCR (`.fast`, no language correction) — cheap enough for extensions.
    public static func extractOCR(from cgImage: CGImage, maxCharacters: Int = 800) -> String {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .fast
        request.usesLanguageCorrection = false
        try? VNImageRequestHandler(cgImage: cgImage, options: [:]).perform([request])
        let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
        return String(lines.joined(separator: "\n").prefix(maxCharacters))
    }

    public static func summarizeLocally(ocrText: String, appName: String?, windowTitle: String?) -> LocalScreenSummary {
        let lines = ocrText.split(whereSeparator: \.isNewline).map { $0.trimmingCharacters(in: .whitespaces) }
        let heading = windowTitle.flatMap { $0.isEmpty ? nil : $0 }
            ?? lines.prefix(6).filter { $0.split(separator: " ").count >= 2 }.max { $0.count < $1.count }

        var counts: [String: Int] = [:]
        for word in ocrText.lowercased().split(whereSeparator: { !$0.isLetter }) where word.count >= 4 {
            let w = String(word)
            if !stopwords.contains(w) { counts[w, default: 0] += 1 }
        }
        let keywords = counts.sorted { $0.value != $1.value ? $0.value > $1.value : $0.key < $1.key }.prefix(5).map(\.key)

        let haystack = [appName, windowTitle, ocrText].compactMap { $0 }.joined(separator: " ").lowercased()
        let work = workSignals.filter { haystack.contains($0) }.count
        let distraction = distractions.first { haystack.contains($0) }
        let isDistracting = distraction != nil && work < 2

        var summary = [appName, heading].compactMap { $0 }.joined(separator: " — ")
        if summary.isEmpty { summary = keywords.isEmpty ? "Nothing readable on screen" : keywords.joined(separator: ", ") }
        if isDistracting, let distraction { summary += " · looks like \(distraction)" }
        else if work > 0 { summary += " · looks like work" }
        return LocalScreenSummary(
            summary: String(summary.prefix(300)), heading: heading, keywords: keywords,
            isDistracting: isDistracting, matchedDistraction: isDistracting ? distraction : nil
        )
    }

    /// Downscales a camera/broadcast frame so its long side is at most `maxLongSide`. Reuse one `CIContext`.
    public static func cgImage(from pixelBuffer: CVPixelBuffer, maxLongSide: CGFloat = 1024, context: CIContext) -> CGImage? {
        let image = CIImage(cvPixelBuffer: pixelBuffer)
        let scale = min(1, maxLongSide / max(image.extent.width, image.extent.height))
        let scaled = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        return context.createCGImage(scaled, from: scaled.extent)
    }

    public static func cgImage(from data: Data) -> CGImage? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceThumbnailMaxPixelSize: 1024,
            kCGImageSourceCreateThumbnailWithTransform: true,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }

    public static func jpegData(_ image: CGImage, quality: Double = 0.6) -> Data? {
        let data = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? data as Data : nil
    }

    /// OCR + summary in one go, shaped for the hub.
    public static func screenContext(
        from image: CGImage, appName: String?, windowTitle: String? = nil, source: ScreenContextSource
    ) -> ScreenContext {
        let ocr = extractOCR(from: image)
        let local = summarizeLocally(ocrText: ocr, appName: appName, windowTitle: windowTitle)
        return ScreenContext(
            app: appName, title: windowTitle, ocrSnippet: ocr, summary: local.summary, source: source, capturedAt: Date().epochMillis
        )
    }
}

/// Optional cloud summary via plover-server. Only used when a token is configured and the user opted in.
public struct PloverVisionClient: Sendable {
    public static let defaultEndpoint = URL(string: "https://plover-server-562340206018.us-central1.run.app/api/infer-screen")!

    public let endpoint: URL
    public let token: String?

    public init(endpoint: URL = PloverVisionClient.defaultEndpoint, token: String?) {
        self.endpoint = endpoint
        self.token = token
    }

    struct Body: Encodable {
        let screenshotBase64: String
        let windowContext: String
    }

    public func inferScreen(_ image: CGImage, windowContext: String) async throws -> String? {
        guard let jpeg = ScreenContextExtractor.jpegData(image) else { return nil }
        var req = URLRequest(url: endpoint, timeoutInterval: 20)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token, !token.isEmpty { req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        req.httpBody = try JSONEncoder().encode(Body(screenshotBase64: jpeg.base64EncodedString(), windowContext: windowContext))
        let (data, response) = try await URLSession.shared.data(for: req)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw SyncTransportError.http(http.statusCode)
        }
        // Response shape isn't pinned yet; accept the common field names.
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        return (json?["summary"] ?? json?["text"] ?? json?["description"]) as? String
    }
}
