import DeviceActivity
import Foundation
import ManagedSettings
import PloverCore

final class DeviceActivityMonitorExtension: DeviceActivityMonitor {
    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        guard activity == .ploverFocus else { return }
        ManagedSettingsStore(named: .ploverFocus).clearAllSettings()
        SharedAppGroupStore.shared.shieldActionState = ShieldActionState()
        DarwinNotificationBridge.post(.intervalEnded)
    }

    override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
        super.eventDidReachThreshold(event, activity: activity)
        SharedAppGroupStore.shared.appendDriftEvent(
            DriftEvent(occurredAt: Date().epochMillis, eventName: event.rawValue, thresholdMinutes: event.driftMinutes)
        )
        DarwinNotificationBridge.post(.drift)
    }
}
