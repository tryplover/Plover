import DeviceActivity
import ManagedSettings

// Shared by the app and its Screen Time extensions so every process talks to the same store / activity.
extension ManagedSettingsStore.Name {
    static let ploverFocus = Self("ploverFocus")
}

extension DeviceActivityName {
    static let ploverFocus = Self("ploverFocus")
}

extension DeviceActivityEvent.Name {
    static let driftThresholdMinutes = [2, 5, 10]

    static func drift(minutes: Int) -> Self { Self("drift.\(minutes)m") }

    var driftMinutes: Int? {
        Int(rawValue.replacingOccurrences(of: "drift.", with: "").replacingOccurrences(of: "m", with: ""))
    }
}
