import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
import PloverCore

/// Maps the synced FocusSyncState onto Screen Time: ManagedSettings shields + a DeviceActivity schedule.
@MainActor
final class ScreenTimeManager: ObservableObject {
    @Published private(set) var authorization: AuthorizationStatus
    @Published var allowlistSelection: FamilyActivitySelection { didSet { save(allowlistSelection, key: "allowlistSelection") } }
    @Published var blocklistSelection: FamilyActivitySelection { didSet { save(blocklistSelection, key: "blocklistSelection") } }
    @Published private(set) var shieldActive = false
    @Published private(set) var lastScheduleNote: String?

    #if targetEnvironment(simulator)
    // Screen Time doesn't work in the Simulator: shields are simulated so the UI and sync stay testable.
    static let isSimulator = true
    #else
    static let isSimulator = false
    #endif

    private let store = ManagedSettingsStore(named: .ploverFocus)
    private let defaults = UserDefaults(suiteName: SharedAppGroupStore.appGroupId) ?? .standard

    init() {
        authorization = Self.isSimulator ? .approved : AuthorizationCenter.shared.authorizationStatus
        allowlistSelection = Self.load(key: "allowlistSelection", from: defaults)
        blocklistSelection = Self.load(key: "blocklistSelection", from: defaults)
    }

    var authorizationText: String {
        if Self.isSimulator { return "Simulator — Screen Time is mocked" }
        switch authorization {
        case .approved: return "Screen Time access granted"
        case .denied: return "Screen Time access denied — enable it in Settings"
        case .notDetermined: return "Screen Time access not requested yet"
        @unknown default: return "Screen Time status unknown"
        }
    }

    func requestAuthorization() async {
        guard !Self.isSimulator else { return }
        try? await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        authorization = AuthorizationCenter.shared.authorizationStatus
    }

    func apply(_ state: FocusSyncState?) {
        let now = Date().epochMillis
        guard let state, state.isFocusLive(now: now) else {
            clear()
            return
        }
        shieldActive = true
        guard !Self.isSimulator, authorization == .approved else { return }

        switch state.blockingMode {
        case .all:
            store.shield.applicationCategories = .all(except: allowlistSelection.applicationTokens)
            store.shield.webDomainCategories = .all(except: allowlistSelection.webDomainTokens)
            store.shield.applications = nil
            store.shield.webDomains = nil
            store.webContent.blockedByFilter = nil
        case .blocklist:
            store.shield.applicationCategories = .specific(blocklistSelection.categoryTokens)
            store.shield.webDomainCategories = .specific(blocklistSelection.categoryTokens)
            store.shield.applications = blocklistSelection.applicationTokens
            store.shield.webDomains = blocklistSelection.webDomainTokens
            let domains = BlockingPolicy.activeBlockedDomains(state: state, now: now, cap: 50)
            store.webContent.blockedByFilter = domains.isEmpty ? nil : .specific(Set(domains.map { WebDomain(domain: $0) }))
        }
        schedule(until: state.endsAt, now: now)
    }

    func clear() {
        shieldActive = false
        guard !Self.isSimulator else { return }
        store.clearAllSettings()
        DeviceActivityCenter().stopMonitoring([.ploverFocus])
    }

    /// Lets the monitor extension clear shields when the session ends even if this app is suspended,
    /// and report drift on the distracting selection.
    private func schedule(until endsAt: Int?, now: Int) {
        let center = DeviceActivityCenter()
        center.stopMonitoring([.ploverFocus])
        guard let endsAt else { return }
        // DeviceActivity rejects intervals under 15 min (`intervalTooShort`); shorter sessions rely on the hub timer.
        guard endsAt - now >= 15 * 60_000 else {
            lastScheduleNote = "Session under 15 min — ends via the hub timer"
            return
        }
        let calendar = Calendar.current
        let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
        let schedule = DeviceActivitySchedule(
            intervalStart: calendar.dateComponents(parts, from: Date(timeIntervalSince1970: Double(now) / 1000)),
            intervalEnd: calendar.dateComponents(parts, from: Date(timeIntervalSince1970: Double(endsAt) / 1000)),
            repeats: false
        )
        let distracting = blocklistSelection
        var events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]
        if !(distracting.applicationTokens.isEmpty && distracting.categoryTokens.isEmpty && distracting.webDomainTokens.isEmpty) {
            for minutes in DeviceActivityEvent.Name.driftThresholdMinutes {
                events[.drift(minutes: minutes)] = DeviceActivityEvent(
                    applications: distracting.applicationTokens, categories: distracting.categoryTokens,
                    webDomains: distracting.webDomainTokens, threshold: DateComponents(minute: minutes)
                )
            }
        }
        do {
            try center.startMonitoring(.ploverFocus, during: schedule, events: events)
            lastScheduleNote = "Monitoring until \(Date(timeIntervalSince1970: Double(endsAt) / 1000).formatted(date: .omitted, time: .shortened))"
        } catch {
            lastScheduleNote = "Schedule failed: \(error.localizedDescription)"
        }
    }

    private func save(_ selection: FamilyActivitySelection, key: String) {
        defaults.set(try? JSONEncoder().encode(selection), forKey: key)
    }

    private static func load(key: String, from defaults: UserDefaults) -> FamilyActivitySelection {
        defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) } ?? FamilyActivitySelection()
    }
}
