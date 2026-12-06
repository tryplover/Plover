import Foundation

/// Mirrors shared/sync-protocol/focus-sync-state.schema.json (v1). Timestamps are epoch milliseconds.
public struct FocusSyncState: Codable, Equatable, Sendable {
    public var version: Int
    public var revision: Int
    public var updatedAt: Int
    public var updatedBy: String
    public var focusActive: Bool
    public var blockingMode: BlockingMode
    public var startedAt: Int?
    public var endsAt: Int?
    public var taskTitle: String?
    public var stepTitle: String?
    public var blockedDomains: [String]
    public var allowlistedApps: [String]
    public var peeks: [String: Int]
    public var devices: [String: DeviceInfo]
    public var clipboard: ClipboardItem?
    public var recentClips: [ClipboardItem]
    public var drops: [FileDrop]
    public var handoffs: [LinkHandoff]

    public init(
        version: Int = 1, revision: Int = 0, updatedAt: Int = Date().epochMillis, updatedBy: String = "local",
        focusActive: Bool = false, blockingMode: BlockingMode = .all, startedAt: Int? = nil, endsAt: Int? = nil,
        taskTitle: String? = nil, stepTitle: String? = nil, blockedDomains: [String] = [],
        allowlistedApps: [String] = [], peeks: [String: Int] = [:], devices: [String: DeviceInfo] = [:],
        clipboard: ClipboardItem? = nil, recentClips: [ClipboardItem] = [], drops: [FileDrop] = [], handoffs: [LinkHandoff] = []
    ) {
        self.version = version
        self.revision = revision
        self.updatedAt = updatedAt
        self.updatedBy = updatedBy
        self.focusActive = focusActive
        self.blockingMode = blockingMode
        self.startedAt = startedAt
        self.endsAt = endsAt
        self.taskTitle = taskTitle
        self.stepTitle = stepTitle
        self.blockedDomains = blockedDomains
        self.allowlistedApps = allowlistedApps
        self.peeks = peeks
        self.devices = devices
        self.clipboard = clipboard
        self.recentClips = recentClips
        self.drops = drops
        self.handoffs = handoffs
    }

    private enum CodingKeys: String, CodingKey {
        case version, revision, updatedAt, updatedBy, focusActive, blockingMode, startedAt, endsAt, taskTitle, stepTitle
        case blockedDomains, allowlistedApps, peeks, devices, clipboard, recentClips, drops, handoffs
    }

    // Continuity fields are newer than v1 hubs and best-effort: a missing or malformed one must not drop focus state.
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        version = try c.decode(Int.self, forKey: .version)
        revision = try c.decode(Int.self, forKey: .revision)
        updatedAt = try c.decode(Int.self, forKey: .updatedAt)
        updatedBy = try c.decode(String.self, forKey: .updatedBy)
        focusActive = try c.decode(Bool.self, forKey: .focusActive)
        blockingMode = try c.decode(BlockingMode.self, forKey: .blockingMode)
        startedAt = try c.decodeIfPresent(Int.self, forKey: .startedAt)
        endsAt = try c.decodeIfPresent(Int.self, forKey: .endsAt)
        taskTitle = try c.decodeIfPresent(String.self, forKey: .taskTitle)
        stepTitle = try c.decodeIfPresent(String.self, forKey: .stepTitle)
        blockedDomains = try c.decode([String].self, forKey: .blockedDomains)
        allowlistedApps = try c.decode([String].self, forKey: .allowlistedApps)
        peeks = try c.decode([String: Int].self, forKey: .peeks)
        devices = try c.decode([String: DeviceInfo].self, forKey: .devices)
        clipboard = (try? c.decodeIfPresent(ClipboardItem.self, forKey: .clipboard)) ?? nil
        recentClips = (try? c.decodeIfPresent([ClipboardItem].self, forKey: .recentClips)) ?? []
        drops = (try? c.decodeIfPresent([FileDrop].self, forKey: .drops)) ?? []
        handoffs = (try? c.decodeIfPresent([LinkHandoff].self, forKey: .handoffs)) ?? []
    }

    /// Focus is on and its end time (if any) hasn't passed — the hub may not have reconciled yet.
    public func isFocusLive(now: Int = Date().epochMillis) -> Bool {
        guard focusActive else { return false }
        if let endsAt { return now < endsAt }
        return true
    }

    public func remainingSeconds(now: Int = Date().epochMillis) -> Int? {
        guard isFocusLive(now: now), let endsAt else { return nil }
        return max(0, (endsAt - now) / 1000)
    }
}

public enum BlockingMode: String, Codable, Sendable, CaseIterable {
    case all
    case blocklist
}

public enum DevicePlatform: String, Codable, Sendable, CaseIterable {
    case macos, ipados, ios, windows, chrome
}

public struct DeviceInfo: Codable, Equatable, Sendable, Identifiable {
    public var deviceId: String
    public var name: String
    public var platform: DevicePlatform
    public var online: Bool
    public var lastSeen: Int
    public var shieldActive: Bool
    public var blockingCapability: String?
    public var screenContext: ScreenContext?

    public var id: String { deviceId }

    public init(
        deviceId: String, name: String, platform: DevicePlatform, online: Bool, lastSeen: Int,
        shieldActive: Bool, blockingCapability: String? = nil, screenContext: ScreenContext? = nil
    ) {
        self.deviceId = deviceId
        self.name = name
        self.platform = platform
        self.online = online
        self.lastSeen = lastSeen
        self.shieldActive = shieldActive
        self.blockingCapability = blockingCapability
        self.screenContext = screenContext
    }
}

public enum ScreenContextSource: String, Codable, Sendable, CaseIterable {
    case replaykitOCR = "replaykit-ocr"
    case usbCMIOOCR = "usb-cmio-ocr"
    case shortcuts
    case screencapturekit
    case axWorkspace = "ax-workspace"
    case win32UIA = "win32-uia"
    case geminiVision = "gemini-vision"
}

public struct ScreenContext: Codable, Equatable, Sendable {
    public var app: String?
    public var title: String?
    public var urlHost: String?
    public var ocrSnippet: String?
    public var summary: String?
    public var source: ScreenContextSource?
    public var confidence: Double?
    public var capturedAt: Int

    public init(
        app: String? = nil, title: String? = nil, urlHost: String? = nil, ocrSnippet: String? = nil,
        summary: String? = nil, source: ScreenContextSource? = nil, confidence: Double? = nil,
        capturedAt: Int = Date().epochMillis
    ) {
        self.app = app
        self.title = title
        self.urlHost = urlHost
        self.ocrSnippet = ocrSnippet
        self.summary = summary
        self.source = source
        self.confidence = confidence
        self.capturedAt = capturedAt
    }

    private enum CodingKeys: String, CodingKey {
        case app, title, urlHost, ocrSnippet, summary, source, confidence, capturedAt
    }

    // The hub passes `source` through unvalidated, so an unknown value must not fail the whole state.
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        app = try c.decodeIfPresent(String.self, forKey: .app)
        title = try c.decodeIfPresent(String.self, forKey: .title)
        urlHost = try c.decodeIfPresent(String.self, forKey: .urlHost)
        ocrSnippet = try c.decodeIfPresent(String.self, forKey: .ocrSnippet)
        summary = try c.decodeIfPresent(String.self, forKey: .summary)
        source = (try? c.decodeIfPresent(String.self, forKey: .source)).flatMap { ScreenContextSource(rawValue: $0) }
        confidence = try c.decodeIfPresent(Double.self, forKey: .confidence)
        capturedAt = try c.decode(Int.self, forKey: .capturedAt)
    }
}

/// Body of `PATCH /v1/state`. Nil fields are omitted; `focusActive: false` makes the hub clear start/end/peeks.
public struct FocusSyncPatch: Codable, Equatable, Sendable {
    public var updatedBy: String?
    public var focusActive: Bool?
    public var blockingMode: BlockingMode?
    public var startedAt: Int?
    public var endsAt: Int?
    public var taskTitle: String?
    public var stepTitle: String?
    public var blockedDomains: [String]?
    public var allowlistedApps: [String]?
    public var peeks: [String: Int]?

    public init(
        updatedBy: String? = nil, focusActive: Bool? = nil, blockingMode: BlockingMode? = nil,
        startedAt: Int? = nil, endsAt: Int? = nil, taskTitle: String? = nil, stepTitle: String? = nil,
        blockedDomains: [String]? = nil, allowlistedApps: [String]? = nil, peeks: [String: Int]? = nil
    ) {
        self.updatedBy = updatedBy
        self.focusActive = focusActive
        self.blockingMode = blockingMode
        self.startedAt = startedAt
        self.endsAt = endsAt
        self.taskTitle = taskTitle
        self.stepTitle = stepTitle
        self.blockedDomains = blockedDomains
        self.allowlistedApps = allowlistedApps
        self.peeks = peeks
    }
}

/// Body of `POST /v1/devices/:id/heartbeat`. The hub keeps its previous value for any omitted field.
public struct HeartbeatPayload: Codable, Equatable, Sendable {
    public var name: String?
    public var platform: DevicePlatform?
    public var shieldActive: Bool?
    public var blockingCapability: String?
    public var screenContext: ScreenContext?

    public init(
        name: String? = nil, platform: DevicePlatform? = nil, shieldActive: Bool? = nil,
        blockingCapability: String? = nil, screenContext: ScreenContext? = nil
    ) {
        self.name = name
        self.platform = platform
        self.shieldActive = shieldActive
        self.blockingCapability = blockingCapability
        self.screenContext = screenContext
    }
}

public enum BuddyAnimationState: String, Codable, Sendable, CaseIterable {
    case idle, working, focus, `break`, nudging, celebrating

    public var accessibilityLabel: String {
        switch self {
        case .idle: "Plover is resting"
        case .working: "Plover is working with you"
        case .focus: "Plover is focusing"
        case .break: "Plover is on a break"
        case .nudging: "Plover has something for you"
        case .celebrating: "Plover is celebrating"
        }
    }
}

/// Port of `normalizeDomain` in services/sync-hub/server.mjs — keep the two in lockstep.
public func normalizeDomain(_ raw: String) -> String? {
    var value = raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    if value.isEmpty { return nil }
    let shortcuts = [
        "yt": "youtube.com", "fb": "facebook.com", "ig": "instagram.com",
        "insta": "instagram.com", "x": "x.com", "tw": "x.com",
    ]
    if let hit = shortcuts[value] { return hit }
    if let scheme = value.range(of: "^[a-z]+://", options: .regularExpression) {
        value.removeSubrange(scheme)
    }
    value = String(value.split(separator: "/", maxSplits: 1, omittingEmptySubsequences: false)[0])
    value = String(value.prefix { $0 != "?" && $0 != "#" })
    if value.hasPrefix("www.") { value.removeFirst(4) }
    if let port = value.range(of: ":\\d+$", options: .regularExpression) { value.removeSubrange(port) }
    if !value.contains(".") { value += ".com" }
    guard value.range(of: "^[a-z0-9.-]+\\.[a-z]{2,}$", options: .regularExpression) != nil else { return nil }
    return value
}

public extension Date {
    var epochMillis: Int { Int(timeIntervalSince1970 * 1000) }
}
