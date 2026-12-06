import AppKit
import PloverCore
import UserNotifications

/// Plover Drop + Link Handoff on the Mac: sends files, auto-saves incoming ones to ~/Downloads/Plover Drop,
/// and opens or offers links other devices hand off.
@MainActor
final class MacDropManager: ObservableObject {
    struct Received: Identifiable {
        let drop: FileDrop
        let file: URL
        var id: String { drop.id }
    }

    @Published private(set) var received: [Received] = []
    @Published private(set) var pendingHandoff: LinkHandoff?
    @Published private(set) var status: String?
    @Published var autoOpenLinks = UserDefaults.standard.bool(forKey: "autoOpenHandoffs") {
        didSet { UserDefaults.standard.set(autoOpenLinks, forKey: "autoOpenHandoffs") }
    }

    let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Plover Drop", isDirectory: true)
    private let sync: SyncController
    private let notifier = Notifier()
    private var seen: Set<String> = []

    init(sync: SyncController) {
        self.sync = sync
        sync.onRemoteFile = { [weak self] in self?.receive($0) }
        sync.onRemoteHandoff = { [weak self] in self?.receive($0) }
    }

    @discardableResult
    func send(_ files: [URL], to target: String? = nil) async -> Bool {
        var ok = true
        for file in files {
            status = "Sending \(file.lastPathComponent)…"
            ok = await sync.uploadFile(url: file, targetDeviceId: target) != nil && ok
        }
        status = ok ? "Sent \(files.count == 1 ? files[0].lastPathComponent : "\(files.count) files")" : nil
        return ok
    }

    /// For `.onDrop(of: [.fileURL])`; `onSent` runs once every file has been sent.
    func accept(_ providers: [NSItemProvider], to target: String? = nil, onSent: (@MainActor (Bool) -> Void)? = nil) -> Bool {
        let providers = providers.filter { $0.canLoadObject(ofClass: URL.self) }
        guard !providers.isEmpty else { return false }
        Task {
            var urls: [URL] = []
            for provider in providers {
                if let url = await withCheckedContinuation({ (c: CheckedContinuation<URL?, Never>) in
                    _ = provider.loadObject(ofClass: URL.self) { url, _ in c.resume(returning: url) }
                }), url.isFileURL { urls.append(url) }
            }
            let ok = await send(urls, to: target)
            onSent?(ok)
        }
        return true
    }

    func dismissHandoff() { pendingHandoff = nil }

    private func receive(_ drop: FileDrop) {
        guard seen.insert(drop.id).inserted else { return }
        Task {
            guard let file = await sync.downloadFile(drop: drop, into: folder) else { return }
            received.insert(Received(drop: drop, file: file), at: 0)
            notifier.post(title: "\(drop.sourceDeviceName) sent \(file.lastPathComponent)", body: "Saved to Downloads › Plover Drop", open: file)
        }
    }

    private func receive(_ handoff: LinkHandoff) {
        guard let url = handoff.webURL else { return }
        if autoOpenLinks {
            NSWorkspace.shared.open(url)
        } else {
            pendingHandoff = handoff
            notifier.post(title: "Open link from \(handoff.sourceDeviceName)", body: handoff.title ?? url.absoluteString, open: url)
        }
    }
}

/// Native banners; clicking one opens the file or link it carries.
private final class Notifier: NSObject, UNUserNotificationCenterDelegate {
    override init() {
        super.init()
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }

    func post(title: String, body: String, open url: URL) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.userInfo = ["url": url.absoluteString]
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: nil))
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async
        -> UNNotificationPresentationOptions { [.banner, .sound] }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let raw = response.notification.request.content.userInfo["url"] as? String, let url = URL(string: raw) else { return }
        // File drops reveal in Finder rather than opening an untrusted file straight away.
        await MainActor.run {
            if url.isFileURL { NSWorkspace.shared.activateFileViewerSelecting([url]) } else { NSWorkspace.shared.open(url) }
        }
    }
}
