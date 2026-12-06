import Foundation

/// The one owner of hub state in a host app: live subscription, heartbeats, and focus commands.
@MainActor
public final class SyncController: ObservableObject {
    @Published public private(set) var state: FocusSyncState?
    @Published public private(set) var connected = false
    @Published public private(set) var config: HubConfig
    @Published public var lastError: String?
    @Published public var shieldActive = false { didSet { if shieldActive != oldValue { heartbeatSoon() } } }
    @Published public var screenContext: ScreenContext? { didSet { heartbeatSoon() } }

    public let platform: DevicePlatform
    public let deviceName: String
    public var blockingCapability: String?
    /// Continuity items another device sent to this one (or to everyone). Never fired for our own sends.
    public var onRemoteClipboard: ((ClipboardItem) -> Void)?
    public var onRemoteFile: ((FileDrop) -> Void)?
    public var onRemoteHandoff: ((LinkHandoff) -> Void)?

    private let store: SharedAppGroupStore
    private var transport: SyncTransport
    private var streamTask: Task<Void, Never>?
    private var heartbeatTask: Task<Void, Never>?
    private var pendingHeartbeat: Task<Void, Never>?

    public init(platform: DevicePlatform, deviceName: String, blockingCapability: String?, store: SharedAppGroupStore = .shared) {
        self.platform = platform
        self.deviceName = deviceName
        self.blockingCapability = blockingCapability
        self.store = store
        let config = store.hubConfigOrCreate(deviceIdPrefix: platform.rawValue)
        self.config = config
        transport = LocalHubTransport(config: config)
        state = store.focusState
    }

    public var deviceId: String { config.deviceId }

    public func start() {
        stop()
        let transport = transport
        streamTask = Task { [weak self] in
            for await event in transport.subscribe() {
                guard let self else { return }
                switch event {
                case .state(let s): self.receive(s)
                case .clipboard(let clip):
                    if clip.sourceDeviceId != self.deviceId { self.onRemoteClipboard?(clip) }
                case .file(let drop):
                    if self.isForMe(source: drop.sourceDeviceId, target: drop.targetDeviceId) { self.onRemoteFile?(drop) }
                case .handoff(let handoff):
                    if self.isForMe(source: handoff.sourceDeviceId, target: handoff.targetDeviceId) { self.onRemoteHandoff?(handoff) }
                case .connection(let up):
                    self.connected = up
                    if up { self.lastError = nil; self.heartbeatSoon() }
                }
            }
        }
        heartbeatTask = Task { [weak self] in
            while !Task.isCancelled {
                await self?.sendHeartbeat()
                try? await Task.sleep(nanoseconds: 15_000_000_000) // hub marks devices stale after 45s
            }
        }
    }

    public func stop() {
        streamTask?.cancel()
        heartbeatTask?.cancel()
        connected = false
    }

    public func updateConfig(url: String, token: String?) {
        config.url = url
        config.token = token?.isEmpty == true ? nil : token
        store.hubConfig = config
        transport = LocalHubTransport(config: config)
        start()
    }

    public func startFocus(mode: BlockingMode, minutes: Int, task: String?) async {
        let now = Date().epochMillis
        await patch(FocusSyncPatch(
            focusActive: true, blockingMode: mode, startedAt: now, endsAt: now + minutes * 60_000,
            taskTitle: task?.isEmpty == false ? task : "Deep work session"
        ))
    }

    public func endFocus() async {
        await patch(FocusSyncPatch(focusActive: false))
    }

    public func setBlockingMode(_ mode: BlockingMode) async {
        await patch(FocusSyncPatch(blockingMode: mode))
    }

    public func peek(domain: String, minutes: Int = 5) async {
        guard let domain = normalizeDomain(domain) else { return }
        let now = Date().epochMillis
        var peeks = (state?.peeks ?? [:]).filter { $0.value > now }
        peeks[domain] = now + minutes * 60_000
        await patch(FocusSyncPatch(peeks: peeks))
    }

    public func patch(_ patch: FocusSyncPatch) async {
        var patch = patch
        patch.updatedBy = patch.updatedBy ?? deviceId
        do {
            receive(try await transport.patchState(patch))
        } catch {
            lastError = error.localizedDescription
        }
    }

    public func sendHeartbeat() async {
        let payload = HeartbeatPayload(
            name: config.deviceName ?? deviceName, platform: platform, shieldActive: shieldActive,
            blockingCapability: blockingCapability, screenContext: screenContext
        )
        do {
            try await transport.sendHeartbeat(deviceId: deviceId, payload)
        } catch {
            lastError = error.localizedDescription
        }
    }

    // MARK: Continuity

    public var sender: ContinuitySender { ContinuitySender(deviceId: deviceId, deviceName: config.deviceName ?? deviceName) }

    public func isForMe(source: String, target: String?) -> Bool {
        FocusSyncState.isAddressed(to: deviceId, source: source, target: target)
    }

    @discardableResult
    public func pushClipboard(text: String) async -> ClipboardItem? {
        await run { try await $0.pushClipboard(text: text, from: self.sender) }
    }

    @discardableResult
    public func pushHandoff(url: String, title: String? = nil, targetDeviceId: String? = nil) async -> LinkHandoff? {
        await run { try await $0.pushHandoff(url: url, title: title, targetDeviceId: targetDeviceId, from: self.sender) }
    }

    @discardableResult
    public func uploadFile(url: URL, targetDeviceId: String? = nil) async -> FileDrop? {
        await run { try await $0.uploadFile(at: url, targetDeviceId: targetDeviceId, from: self.sender) }
    }

    public func downloadFile(drop: FileDrop, into directory: URL) async -> URL? {
        await run { try await $0.downloadFile(drop, into: directory) }
    }

    private func run<T>(_ call: (SyncTransport) async throws -> T) async -> T? {
        do {
            return try await call(transport)
        } catch {
            lastError = error.localizedDescription
            return nil
        }
    }

    /// Coalesces bursts of shield/context changes into one heartbeat.
    private func heartbeatSoon() {
        pendingHeartbeat?.cancel()
        pendingHeartbeat = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            await self?.sendHeartbeat()
        }
    }

    private func receive(_ new: FocusSyncState) {
        guard new != state else { return }
        state = new
        store.focusState = new
    }
}
