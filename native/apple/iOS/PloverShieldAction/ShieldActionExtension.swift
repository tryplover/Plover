import Foundation
import ManagedSettings
import PloverCore

/// "Back to work" closes the shield; "End focus early" needs a second tap, then ends focus everywhere.
final class ShieldActionExtension: ShieldActionDelegate {
    override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        completionHandler(respond(to: action))
    }

    override func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        completionHandler(respond(to: action))
    }

    override func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) {
        completionHandler(respond(to: action))
    }

    private func respond(to action: ShieldAction) -> ShieldActionResponse {
        let store = SharedAppGroupStore.shared
        switch action {
        case .primaryButtonPressed:
            store.shieldActionState = ShieldActionState()
            return .close
        case .secondaryButtonPressed:
            guard store.shieldActionState.confirmingEnd else {
                store.shieldActionState = ShieldActionState(confirmingEnd: true)
                return .defer // re-renders the shield with the confirm copy
            }
            ManagedSettingsStore(named: .ploverFocus).clearAllSettings()
            store.shieldActionState = ShieldActionState(confirmingEnd: false, endRequestedAt: Date().epochMillis)
            DarwinNotificationBridge.post(.shieldAction)
            // The host app also ends focus when it next runs; this covers the case where it's suspended.
            if let config = store.hubConfig {
                LocalHubTransport(config: config).patchStateDetached(FocusSyncPatch(updatedBy: config.deviceId, focusActive: false))
            }
            return .close
        @unknown default:
            return .close
        }
    }
}
