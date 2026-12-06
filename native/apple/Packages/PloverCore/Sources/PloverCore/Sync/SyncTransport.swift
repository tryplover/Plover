import Foundation

public enum SyncEvent: Sendable, Equatable {
    case state(FocusSyncState)
    case connection(Bool)
}

public enum SyncTransportError: Error, LocalizedError {
    case invalidURL(String)
    case http(Int)
    case notImplemented

    public var errorDescription: String? {
        switch self {
        case .invalidURL(let url): "Invalid hub URL: \(url)"
        case .http(let code): "Hub returned HTTP \(code)"
        case .notImplemented: "This transport is not implemented yet"
        }
    }
}

public protocol SyncTransport: Sendable {
    func fetchState() async throws -> FocusSyncState
    func patchState(_ patch: FocusSyncPatch) async throws -> FocusSyncState
    func sendHeartbeat(deviceId: String, _ payload: HeartbeatPayload) async throws
    /// Live state stream; reconnects on its own until the consumer stops iterating.
    func subscribe() -> AsyncStream<SyncEvent>
}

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
                            } else if line.hasPrefix("data:"), event == "state" {
                                let json = Data(line.dropFirst(5).trimmingCharacters(in: .whitespaces).utf8)
                                if let state = try? JSONDecoder().decode(FocusSyncState.self, from: json) {
                                    continuation.yield(.state(state))
                                }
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

/// Swap point for cloud sync: implement these four calls against Supabase (a `focus_sync_state` row +
/// Realtime channel for `subscribe`) and hand it to `SyncController` instead of `LocalHubTransport`.
public struct SupabaseTransportStub: SyncTransport {
    public init() {}
    public func fetchState() async throws -> FocusSyncState { throw SyncTransportError.notImplemented }
    public func patchState(_ patch: FocusSyncPatch) async throws -> FocusSyncState { throw SyncTransportError.notImplemented }
    public func sendHeartbeat(deviceId: String, _ payload: HeartbeatPayload) async throws { throw SyncTransportError.notImplemented }
    public func subscribe() -> AsyncStream<SyncEvent> { AsyncStream { $0.finish() } }
}
