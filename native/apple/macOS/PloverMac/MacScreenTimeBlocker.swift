import AppKit
import PloverCore
import SwiftUI

/// System-wide shield on macOS (no Screen Time API here): watches the frontmost app and the active browser tab,
/// and covers every screen with a Plover shield when `BlockingPolicy` says block.
@MainActor
final class MacScreenTimeBlocker: ObservableObject {
    struct Target: Equatable {
        let appName: String
        let bundleId: String
        let domain: String?
        let reason: String
    }

    @Published private(set) var blocked: Target?
    @Published var confirmingEnd = false

    private let sync: SyncController
    private var state: FocusSyncState?
    private var appPeeks: [String: Date] = [:]
    private var lastWorkApp: NSRunningApplication?
    private var panels: [NSPanel] = []
    private var timer: Timer?

    init(sync: SyncController) {
        self.sync = sync
    }

    var statusText: String {
        guard state?.isFocusLive() == true else { return "Idle — arms when focus starts" }
        if let blocked { return "Shielding \(blocked.appName) (\(blocked.reason))" }
        return state?.blockingMode == .all ? "Armed: everything except allowlisted apps" : "Armed: blocklisted sites and apps"
    }

    func start() {
        NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main
        ) { [weak self] _ in Task { @MainActor in self?.evaluate() } }
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.evaluate() }
        }
    }

    func update(state: FocusSyncState?) {
        self.state = state
        if state?.isFocusLive() != true { appPeeks.removeAll() }
        evaluate()
    }

    private func evaluate() {
        guard let state, state.isFocusLive(), let front = NSWorkspace.shared.frontmostApplication,
              let bundleId = front.bundleIdentifier
        else { return show(nil) }
        if (appPeeks[bundleId] ?? .distantPast) > Date() { return show(nil) }
        let domain = BlockingPolicy.browserBundleIds.contains(bundleId) ? Self.activeTabHost(bundleId: bundleId) : nil
        let name = front.localizedName ?? bundleId
        switch BlockingPolicy.decision(bundleId: bundleId, appName: name, domain: domain, state: state) {
        case .allow:
            if bundleId != Bundle.main.bundleIdentifier { lastWorkApp = front }
            show(nil)
        case .block(let reason):
            show(Target(appName: name, bundleId: bundleId, domain: domain.flatMap(normalizeDomain), reason: reason))
        }
    }

    private func show(_ target: Target?) {
        guard target != blocked else { return }
        blocked = target
        confirmingEnd = false
        panels.forEach { $0.orderOut(nil) }
        panels = []
        guard target != nil else { return }
        for screen in NSScreen.screens {
            let panel = NSPanel(contentRect: screen.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
            panel.level = .screenSaver
            panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
            panel.isOpaque = false
            panel.backgroundColor = .clear
            panel.contentView = NSHostingView(rootView: MacShieldView(blocker: self, sync: sync))
            panel.setFrame(screen.frame, display: true)
            panel.orderFrontRegardless()
            panels.append(panel)
        }
    }

    func backToWork() {
        guard let blocked else { return }
        NSRunningApplication.runningApplications(withBundleIdentifier: blocked.bundleId).forEach { $0.hide() }
        (lastWorkApp ?? NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.finder").first)?.activate()
        show(nil)
    }

    func peek() {
        guard let blocked else { return }
        if blocked.domain != nil, state?.blockedDomains.contains(blocked.reason) == true {
            Task { await sync.peek(domain: blocked.reason) }
        } else {
            appPeeks[blocked.bundleId] = Date().addingTimeInterval(5 * 60)
        }
        show(nil)
    }

    func endFocusTapped() {
        guard confirmingEnd else { return confirmingEnd = true }
        Task { await sync.endFocus() }
        show(nil)
    }

    /// Active tab host for Chromium browsers and Safari via AppleScript (needs Automation permission).
    static func activeTabHost(bundleId: String) -> String? {
        let source = bundleId == "com.apple.Safari"
            ? "tell application id \"com.apple.Safari\" to get URL of front document"
            : "tell application id \"\(bundleId)\" to get URL of active tab of front window"
        var error: NSDictionary?
        guard let url = NSAppleScript(source: source)?.executeAndReturnError(&error).stringValue else { return nil }
        return URL(string: url)?.host
    }
}

struct MacShieldView: View {
    @ObservedObject var blocker: MacScreenTimeBlocker
    @ObservedObject var sync: SyncController

    var body: some View {
        ZStack {
            PloverTokens.bg.opacity(0.97).ignoresSafeArea()
            VStack(spacing: 20) {
                PloverBuddyView(state: .nudging).frame(height: 200)
                Text(blocker.confirmingEnd ? "End focus on all devices?" : "Still on it?")
                    .font(.system(size: 40, weight: .bold))
                Text("\(blocker.blocked?.appName ?? "This")\(blocker.blocked?.domain.map { " · \($0)" } ?? "") is blocked during focus.")
                    .font(.title3)
                TimelineView(.periodic(from: .now, by: 1)) { _ in
                    Text([sync.state?.taskTitle, sync.state?.remainingSeconds().map { "\(formatCountdown($0)) left" }]
                        .compactMap { $0 }.joined(separator: " · "))
                        .font(.title3.monospacedDigit()).foregroundStyle(PloverTokens.inkSecondary)
                }
                HStack(spacing: 12) {
                    Button("Back to work") { blocker.backToWork() }.buttonStyle(PloverButtonStyle(.brand)).keyboardShortcut(.defaultAction)
                    Button("Peek 5 min") { blocker.peek() }.buttonStyle(PloverButtonStyle(.quiet))
                    Button(blocker.confirmingEnd ? "Yes, end focus everywhere" : "End focus early") { blocker.endFocusTapped() }
                        .buttonStyle(PloverButtonStyle(.danger))
                }
            }
            .foregroundStyle(PloverTokens.ink)
            .padding(40)
        }
    }
}
