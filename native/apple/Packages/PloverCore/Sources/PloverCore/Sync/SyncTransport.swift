import Foundation
import UniformTypeIdentifiers

public enum SyncEvent: Sendable, Equatable {
    case state(FocusSyncState)
    case clipboard(ClipboardItem)
    case file(FileDrop)
    case handoff(LinkHandoff)
    case connection(Bool)

    /// One SSE message from `/v1/events`; nil for unknown events or bad JSON.
    public static func parse(event: String, data: String) -> SyncEvent? {
        let json = Data(data.utf8), d = JSONDecoder()
        switch event {
        case "state": return (try? d.decode(FocusSyncState.self, from: json)).map(SyncEvent.state)
        case "clipboard": return (try? d.decode(ClipboardItem.self, from: json)).map(SyncEvent.clipboard)
        case "file": return (try? d.decode(FileDrop.self, from: json)).map(SyncEvent.file)
        case "handoff": return (try? d.decode(LinkHandoff.self, from: json)).map(SyncEvent.handoff)
        default: return nil
        }
    }
}

/// Who is sending a clip, link or file (the hub stamps it onto the item).
public struct ContinuitySender: Sendable, Equatable {
    public var deviceId: String
    public var deviceName: String
    public init(deviceId: String, deviceName: String) {
        self.deviceId = deviceId
        self.deviceName = deviceName
    }
}

public enum SyncTransportError: Error, LocalizedError {
    case invalidURL(String)
    case http(Int)
    case notImplemented
    case invalidLink
    case fileTooLarge

    public var errorDescription: String? {
        switch self {
        case .invalidURL(let url): "Invalid hub URL: \(url)"
        case .http(let code): "Hub returned HTTP \(code)"
        case .notImplemented: "This transport is not implemented yet"
        case .invalidLink: "Only http and https links can be handed off"
        case .fileTooLarge: "Plover Drop files are limited to 50 MB"
        }
    }
}

public protocol SyncTransport: Sendable {
    func fetchState() async throws -> FocusSyncState
    func patchState(_ patch: FocusSyncPatch) async throws -> FocusSyncState
    func sendHeartbeat(deviceId: String, _ payload: HeartbeatPayload) async throws
    /// Live state stream; reconnects on its own until the consumer stops iterating.
    func subscribe() -> AsyncStream<SyncEvent>
    func pushClipboard(text: String, from: ContinuitySender) async throws -> ClipboardItem
    func pushHandoff(url: String, title: String?, targetDeviceId: String?, from: ContinuitySender) async throws -> LinkHandoff
    func uploadFile(at fileURL: URL, targetDeviceId: String?, from: ContinuitySender) async throws -> FileDrop
    /// Downloads into `directory` under the drop's sanitized name; returns the saved file.
    func downloadFile(_ drop: FileDrop, into directory: URL) async throws -> URL
}

/// Hub upload cap (`MAX_FILE_BYTES` in server.mjs).
public let maxDropBytes = 50 * 1024 * 1024

/// Talks to services/sync-hub over REST + SSE (`/v1/events`).
public struct LocalHubTransport: SyncTransport {
    public let config: HubConfig
    let session: URLSession

    public init(config: HubConfig, session: URLSession = .shared) {
        self.config = config
        self.session = session
    }

    public func fetchState() async throws -> FocusSyncState {
        try JSONDecoder().decode(FocusSyncState.self, from: await data(request("v1/state")))
    }

    public func patchState(_ patch: FocusSyncPatch) async throws -> FocusSyncState {
        try JSONDecoder().decode(FocusSyncState.self, from: await data(request("v1/state", method: "PATCH", body: patch)))
    }

    public func sendHeartbeat(deviceId: String, _ payload: HeartbeatPayload) async throws {
        _ = try await data(heartbeatRequest(deviceId: deviceId, payload))
    }

    /// For extensions that may be torn down at any moment: fire the request and don't wait.
    public func sendHeartbeatDetached(deviceId: String, _ payload: HeartbeatPayload) {
        guard let req = try? heartbeatRequest(deviceId: deviceId, payload) else { return }
        session.dataTask(with: req).resume()
    }

    public func patchStateDetached(_ patch: FocusSyncPatch) {
        guard let req = try? request("v1/state", method: "PATCH", body: patch) else { return }
        session.dataTask(with: req).resume()
    }

    public func subscribe() -> AsyncStream<SyncEvent> {
        AsyncStream { continuation in
            let task = Task {
                var backoff: UInt64 = 1
                while !Task.isCancelled {
                    do {
                        var req = try request("v1/events")
                        req.timeoutInterval = 60 // hub sends a keepalive every 5s
                        req.setValue("text/event-stream", forHTTPHeaderField: "Accept")
                        let (bytes, response) = try await session.bytes(for: req)
                        try Self.check(response)
                        continuation.yield(.connection(true))
                        backoff = 1
                        var event = ""
                        // `lines` drops blank separators, so dispatch on each `data:` line (the hub sends one per event).
                        for try await line in bytes.lines {
                            if line.hasPrefix("event:") {
                                event = line.dropFirst(6).trimmingCharacters(in: .whitespaces)
                            } else if line.hasPrefix("data:"),
                                      let parsed = SyncEvent.parse(event: event, data: String(line.dropFirst(5))) {
                                continuation.yield(parsed)
                            }
                        }
                    } catch {}
                    if Task.isCancelled { break }
                    continuation.yield(.connection(false))
                    try? await Task.sleep(nanoseconds: backoff * 1_000_000_000)
                    backoff = min(backoff * 2, 30)
                }
                continuation.finish()
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    private struct Envelope<T: Decodable>: Decodable {
        let clipboard: T?, handoff: T?, drop: T?
        var value: T? { clipboard ?? handoff ?? drop }
    }

    private func unwrap<T: Decodable>(_ data: Data) throws -> T {
        guard let value = try JSONDecoder().decode(Envelope<T>.self, from: data).value else {
            throw DecodingError.dataCorrupted(.init(codingPath: [], debugDescription: "Hub reply had no item"))
        }
        return value
    }

    public func pushClipboard(text: String, from: ContinuitySender) async throws -> ClipboardItem {
        let body = ["text": text, "sourceDeviceId": from.deviceId, "sourceDeviceName": from.deviceName]
        return try unwrap(await data(request("v1/clipboard", method: "POST", body: body)))
    }

    public func pushHandoff(url: String, title: String?, targetDeviceId: String?, from: ContinuitySender) async throws -> LinkHandoff {
        guard let link = continuityWebURL(url) else { throw SyncTransportError.invalidLink }
        var body = ["url": link.absoluteString, "sourceDeviceId": from.deviceId, "sourceDeviceName": from.deviceName]
        body["title"] = title
        body["targetDeviceId"] = targetDeviceId
        return try unwrap(await data(request("v1/handoff", method: "POST", body: body)))
    }

    public func uploadFile(at fileURL: URL, targetDeviceId: String?, from: ContinuitySender) async throws -> FileDrop {
        let values = try fileURL.resourceValues(forKeys: [.fileSizeKey, .contentTypeKey])
        guard (values.fileSize ?? 0) <= maxDropBytes else { throw SyncTransportError.fileTooLarge }
        var req = try request("v1/files", method: "POST")
        req.timeoutInterval = 300
        req.setValue(values.contentType?.preferredMIMEType ?? "application/octet-stream", forHTTPHeaderField: "Content-Type")
        let name = fileURL.lastPathComponent
        req.setValue(name.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? name, forHTTPHeaderField: "X-Plover-Filename")
        req.setValue(from.deviceId, forHTTPHeaderField: "X-Plover-Sender-Id")
        // Header values must be ASCII and the hub stores this one verbatim (Mac names often have a curly ’).
        let folded = from.deviceName.replacingOccurrences(of: "’", with: "'")
            .applyingTransform(.stripDiacritics, reverse: false) ?? from.deviceName
        req.setValue(String(String.UnicodeScalarView(folded.unicodeScalars.filter(\.isASCII))), forHTTPHeaderField: "X-Plover-Sender-Name")
        if let targetDeviceId { req.setValue(targetDeviceId, forHTTPHeaderField: "X-Plover-Target-Id") }
        let (data, response) = try await session.upload(for: req, fromFile: fileURL)
        try Self.check(response)
        return try unwrap(data)
    }

    public func downloadFile(_ drop: FileDrop, into directory: URL) async throws -> URL {
        let id = drop.id.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(["-"])) ?? drop.id
        var req = try request("v1/files/\(id)")
        req.timeoutInterval = 300
        let (temp, response) = try await session.download(for: req)
        try Self.check(response)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let name = sanitizeDropFilename(drop.filename)
        var dest = directory.appendingPathComponent(name)
        if FileManager.default.fileExists(atPath: dest.path) {
            let ext = dest.pathExtension
            let stem = dest.deletingPathExtension().lastPathComponent + " (\(drop.id.prefix(8)))"
            dest = directory.appendingPathComponent(ext.isEmpty ? stem : "\(stem).\(ext)")
            try? FileManager.default.removeItem(at: dest)
        }
        try FileManager.default.moveItem(at: temp, to: dest)
        return dest
    }

    private func heartbeatRequest(deviceId: String, _ payload: HeartbeatPayload) throws -> URLRequest {
        let id = deviceId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? deviceId
        return try request("v1/devices/\(id)/heartbeat", method: "POST", body: payload)
    }

    private func request(_ path: String, method: String = "GET", body: (some Encodable)? = nil as String?) throws -> URLRequest {
        guard let base = config.baseURL, let url = URL(string: path, relativeTo: base.appendingPathComponent("/"))
        else { throw SyncTransportError.invalidURL(config.url) }
        var req = URLRequest(url: url, timeoutInterval: 10)
        req.httpMethod = method
        if let token = config.token, !token.isEmpty {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            req.httpBody = try JSONEncoder().encode(body)
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        return req
    }

    private func data(_ req: URLRequest) async throws -> Data {
        let (data, response) = try await session.data(for: req)
        try Self.check(response)
        return data
    }

    private static func check(_ response: URLResponse) throws {
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw SyncTransportError.http(http.statusCode)
        }
    }
}

/// Swap point for cloud sync: implement these calls against Supabase (a `focus_sync_state` row +
/// Realtime channel for `subscribe`) and hand it to `SyncController` instead of `LocalHubTransport`.
public struct SupabaseTransportStub: SyncTransport {
    public init() {}
    public func fetchState() async throws -> FocusSyncState { throw SyncTransportError.notImplemented }
    public func patchState(_ patch: FocusSyncPatch) async throws -> FocusSyncState { throw SyncTransportError.notImplemented }
    public func sendHeartbeat(deviceId: String, _ payload: HeartbeatPayload) async throws { throw SyncTransportError.notImplemented }
    public func subscribe() -> AsyncStream<SyncEvent> { AsyncStream { $0.finish() } }
    public func pushClipboard(text: String, from: ContinuitySender) async throws -> ClipboardItem { throw SyncTransportError.notImplemented }
    public func pushHandoff(url: String, title: String?, targetDeviceId: String?, from: ContinuitySender) async throws -> LinkHandoff {
        throw SyncTransportError.notImplemented
    }
    public func uploadFile(at fileURL: URL, targetDeviceId: String?, from: ContinuitySender) async throws -> FileDrop {
        throw SyncTransportError.notImplemented
    }
    public func downloadFile(_ drop: FileDrop, into directory: URL) async throws -> URL { throw SyncTransportError.notImplemented }
}
