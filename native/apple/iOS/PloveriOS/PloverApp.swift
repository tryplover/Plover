import Combine
import PloverCore
import SwiftUI
import UIKit

@main
struct PloverApp: App {
    @StateObject private var model = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(model)
                .environmentObject(model.sync)
                .environmentObject(model.screenTime)
                .environmentObject(model.pip)
                .environmentObject(model.continuity)
                .tint(PloverTokens.sage)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { model.refreshFromExtensions() }
        }
    }
}

/// Wires the hub, Screen Time and the extensions' App Group messages together.
@MainActor
final class AppModel: ObservableObject {
    let sync: SyncController
    let screenTime = ScreenTimeManager()
    let pip = PiPBuddyController()
    let continuity = ContinuityInbox()
    private let liveActivity = LiveActivityManager()
    @Published private(set) var latestContext: LatestBroadcastContext?
    @Published private(set) var driftEvents: [DriftEvent] = []

    private let store = SharedAppGroupStore.shared
    private var observers: [DarwinNotificationBridge.Observer] = []
    private var cancellables: Set<AnyCancellable> = []
    private var handledEndRequest: Int?

    init() {
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        sync = SyncController(
            platform: isPad ? .ipados : .ios, deviceName: UIDevice.current.name,
            blockingCapability: ScreenTimeManager.isSimulator ? "simulator-mock" : "family-controls"
        )
        handledEndRequest = store.shieldActionState.endRequestedAt

        sync.$state
            .sink { [weak self] state in
                guard let self else { return }
                screenTime.apply(state)
                pip.update(state: state)
                liveActivity.update(state: state)
            }
            .store(in: &cancellables)
        screenTime.$shieldActive
            .sink { [weak self] active in self?.sync.shieldActive = active }
            .store(in: &cancellables)

        observers = DarwinNotificationBridge.Name.allCases.map { name in
            DarwinNotificationBridge.observe(name) { [weak self] in
                Task { @MainActor in self?.refreshFromExtensions() }
            }
        }
        sync.onRemoteHandoff = { [weak self] in self?.continuity.incomingHandoff = $0 }
        refreshFromExtensions()
        sync.start()
    }

    func refreshFromExtensions() {
        latestContext = store.latestBroadcastContext
        driftEvents = store.driftEvents.reversed()
        if let context = latestContext, context.capturedAt != sync.screenContext?.capturedAt {
            sync.screenContext = context.screenContext
        }
        // The shield's "End focus early" may have run while we were suspended; ending is idempotent.
        if let requested = store.shieldActionState.endRequestedAt, requested != handledEndRequest {
            handledEndRequest = requested
            Task { await sync.endFocus() }
        }
    }
}
