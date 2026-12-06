import Foundation

public enum BlockDecision: Equatable, Sendable {
    case allow
    case block(reason: String)

    public var isBlocked: Bool { if case .block = self { true } else { false } }
}

/// Pure decision logic shared by the macOS blocker and the iOS ManagedSettings mapping.
public enum BlockingPolicy {
    /// Apps that must never be shielded, or the user can't get back to Plover / log out / unlock.
    public static let systemExemptBundleIds: Set<String> = [
        "com.apple.finder", "com.apple.dock", "com.apple.systemuiserver", "com.apple.loginwindow",
        "com.apple.controlcenter", "com.apple.notificationcenterui", "com.apple.Spotlight",
        "com.apple.systempreferences", "com.apple.SystemSettings", "com.apple.SecurityAgent",
        "com.apple.screensaver.engine", "com.apple.UserNotificationCenter", "com.apple.WindowManager",
        "com.apple.coreservices.uiagent", "com.apple.accessibility.universalAccessAuthWarn",
        "com.jeffguo.plover.mac", "com.jeffguo.plover", "com.tryplover.plover",
    ]

    public static let browserBundleIds: Set<String> = [
        "com.google.Chrome", "com.apple.Safari", "company.thebrowser.Browser", "com.brave.Browser",
        "com.microsoft.edgemac",
    ]

    /// `blockedDomains` minus live peeks, capped (ManagedSettings `blockedByFilter` is limited to 50).
    public static func activeBlockedDomains(state: FocusSyncState, now: Int, cap: Int = 50) -> [String] {
        Array(state.blockedDomains.filter { !isPeeking($0, state: state, now: now) }.prefix(cap))
    }

    public static func isPeeking(_ domain: String, state: FocusSyncState, now: Int) -> Bool {
        (state.peeks[domain] ?? 0) > now
    }

    /// The blocked domain that covers `host` (exact or subdomain), unless it is being peeked.
    public static func matchingBlockedDomain(host: String, state: FocusSyncState, now: Int) -> String? {
        guard let host = normalizeDomain(host) else { return nil }
        return state.blockedDomains.first { d in
            (host == d || host.hasSuffix("." + d)) && !isPeeking(d, state: state, now: now)
        }
    }

    public static func decision(
        bundleId: String, appName: String? = nil, domain: String? = nil,
        state: FocusSyncState, now: Int = Date().epochMillis
    ) -> BlockDecision {
        guard state.isFocusLive(now: now), !systemExemptBundleIds.contains(bundleId) else { return .allow }
        if let domain, let hit = matchingBlockedDomain(host: domain, state: state, now: now) {
            return .block(reason: hit)
        }
        switch state.blockingMode {
        case .all:
            return state.allowlistedApps.contains(bundleId) ? .allow : .block(reason: appName ?? bundleId)
        case .blocklist:
            // Native apps match a blocked domain by name, e.g. "Discord" ↔ discord.com.
            guard let name = appName?.lowercased().replacingOccurrences(of: " ", with: ""), !name.isEmpty
            else { return .allow }
            let hit = state.blockedDomains.first { d in
                d.split(separator: ".").first.map(String.init) == name && !isPeeking(d, state: state, now: now)
            }
            return hit.map { .block(reason: $0) } ?? .allow
        }
    }
}
