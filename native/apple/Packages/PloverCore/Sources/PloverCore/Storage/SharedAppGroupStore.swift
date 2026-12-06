import Foundation

public struct HubConfig: Codable, Equatable, Sendable {
    public var url: String
    public var token: String?
    public var deviceId: String
    public var deviceName: String?

    #if os(iOS)
    public static let defaultURL = "http://MacBook-Pro-2.local:47821"
    #else
    public static let defaultURL = "http://127.0.0.1:47821"
    #endif

    public init(url: String = HubConfig.defaultURL, token: String? = nil, deviceId: String, deviceName: String? = nil) {
        self.url = url
        self.token = token
        self.deviceId = deviceId
        self.deviceName = deviceName
    }

    public var baseURL: URL? { URL(string: url.trimmingCharacters(in: .whitespaces)) }
}

public struct LatestBroadcastContext: Codable, Equatable, Sendable {
    public var capturedAt: Int
    public var ocrSnippet: String
    public var appBundleId: String?
    public var summary: String
    public var source: ScreenContextSource

    public init(capturedAt: Int, ocrSnippet: String, appBundleId: String?, summary: String, source: ScreenContextSource) {
        self.capturedAt = capturedAt
        self.ocrSnippet = ocrSnippet
        self.appBundleId = appBundleId
        self.summary = summary
        self.source = source
    }

    public var screenContext: ScreenContext {
        ScreenContext(app: appBundleId, ocrSnippet: ocrSnippet, summary: summary, source: source, capturedAt: capturedAt)
    }
}

public struct DriftEvent: Codable, Equatable, Sendable, Identifiable {
    public var occurredAt: Int
    public var eventName: String
    public var thresholdMinutes: Int?

    public var id: String { "\(occurredAt)-\(eventName)" }

    public init(occurredAt: Int, eventName: String, thresholdMinutes: Int?) {
        self.occurredAt = occurredAt
        self.eventName = eventName
        self.thresholdMinutes = thresholdMinutes
    }
}

public struct ShieldActionState: Codable, Equatable, Sendable {
    public var confirmingEnd: Bool
    public var endRequestedAt: Int?

    public init(confirmingEnd: Bool = false, endRequestedAt: Int? = nil) {
        self.confirmingEnd = confirmingEnd
        self.endRequestedAt = endRequestedAt
    }
}

/// App Group storage shared by the host app and its extensions (separate processes).
/// Each value is written to UserDefaults and to a JSON file in the group container; reads prefer the file
/// because suite defaults can serve a stale cache across processes.
public final class SharedAppGroupStore: @unchecked Sendable {
    public static let appGroupId = "group.com.jeffguo.plover"
    public static let shared = SharedAppGroupStore()
    static let maxDriftEvents = 50

    enum Key: String, CaseIterable {
        case focusState, hubConfig, latestBroadcastContext, driftEvents, shieldActionState
    }

    private let defaults: UserDefaults
    private let directory: URL?

    public init(
        suiteName: String = SharedAppGroupStore.appGroupId,
        directory: URL? = SharedAppGroupStore.defaultDirectory
    ) {
        defaults = UserDefaults(suiteName: suiteName) ?? .standard
        self.directory = directory
        if let directory { try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true) }
    }

    // The Mac app has no extensions; touching a group container unentitled triggers a privacy prompt on macOS 15.
    public static var defaultDirectory: URL? {
        #if os(iOS)
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupId)
        #else
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?.appendingPathComponent("Plover")
        #endif
    }

    public var focusState: FocusSyncState? {
        get { load(.focusState) }
        set { save(newValue, .focusState) }
    }

    public var hubConfig: HubConfig? {
        get { load(.hubConfig) }
        set { save(newValue, .hubConfig) }
    }

    public var latestBroadcastContext: LatestBroadcastContext? {
        get { load(.latestBroadcastContext) }
        set { save(newValue, .latestBroadcastContext) }
    }

    public var driftEvents: [DriftEvent] {
        get { load(.driftEvents) ?? [] }
        set { save(Array(newValue.suffix(Self.maxDriftEvents)), .driftEvents) }
    }

    public var shieldActionState: ShieldActionState {
        get { load(.shieldActionState) ?? ShieldActionState() }
        set { save(newValue, .shieldActionState) }
    }

    public func appendDriftEvent(_ event: DriftEvent) {
        driftEvents = driftEvents + [event]
    }

    /// Existing config, or a new one with a stable device id (shared by the app and its extensions).
    public func hubConfigOrCreate(deviceIdPrefix: String) -> HubConfig {
        if let config = hubConfig { return config }
        let suffix = UUID().uuidString.prefix(8).lowercased()
        let config = HubConfig(deviceId: "\(deviceIdPrefix)-\(suffix)")
        hubConfig = config
        return config
    }

    private func fileURL(_ key: Key) -> URL? {
        directory?.appendingPathComponent("\(key.rawValue).json")
    }

    private func load<T: Decodable>(_ key: Key) -> T? {
        let data = fileURL(key).flatMap { try? Data(contentsOf: $0) } ?? defaults.data(forKey: key.rawValue)
        return data.flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    }

    private func save<T: Encodable>(_ value: T?, _ key: Key) {
        guard let value, let data = try? JSONEncoder().encode(value) else {
            defaults.removeObject(forKey: key.rawValue)
            if let url = fileURL(key) { try? FileManager.default.removeItem(at: url) }
            return
        }
        defaults.set(data, forKey: key.rawValue)
        if let url = fileURL(key) { try? data.write(to: url, options: .atomic) }
    }
}
