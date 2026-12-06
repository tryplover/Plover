#if canImport(ActivityKit) && os(iOS)
import ActivityKit
import Foundation

/// Live Activity (Lock Screen + Dynamic Island) for a focus session. Shared by PloveriOS and PloverLiveActivity.
public struct PloverFocusAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable, Sendable {
        public var focusActive: Bool
        public var endsAt: Date?
        public var taskTitle: String
        public var blockingMode: BlockingMode
        public var buddyState: BuddyAnimationState
        public var shieldedDevicesCount: Int

        public init(focusActive: Bool, endsAt: Date?, taskTitle: String, blockingMode: BlockingMode,
                    buddyState: BuddyAnimationState, shieldedDevicesCount: Int) {
            self.focusActive = focusActive
            self.endsAt = endsAt
            self.taskTitle = taskTitle
            self.blockingMode = blockingMode
            self.buddyState = buddyState
            self.shieldedDevicesCount = shieldedDevicesCount
        }

        public init(_ state: FocusSyncState) {
            self.init(
                focusActive: state.isFocusLive(), endsAt: state.endsAt.map { Date(timeIntervalSince1970: Double($0) / 1000) },
                taskTitle: state.taskTitle ?? "Focus", blockingMode: state.blockingMode, buddyState: .focus,
                shieldedDevicesCount: state.devices.values.filter { $0.online && $0.shieldActive }.count
            )
        }
    }

    public init() {}
}
#endif
