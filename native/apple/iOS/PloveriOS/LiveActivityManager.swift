import ActivityKit
import PloverCore

/// Mirrors hub focus into one Lock Screen / Dynamic Island Live Activity: start on focus, update on change, end after.
@MainActor
final class LiveActivityManager {
    private var activity = Activity<PloverFocusAttributes>.activities.first // survive relaunch mid-session
    private var last: PloverFocusAttributes.ContentState?

    func update(state: FocusSyncState?) {
        guard let state, state.isFocusLive() else { return end() }
        let content = PloverFocusAttributes.ContentState(state)
        guard content != last else { return }
        last = content
        let staleDate = content.endsAt.map { $0.addingTimeInterval(60) }
        if let activity {
            Task { await activity.update(ActivityContent(state: content, staleDate: staleDate)) }
        } else if ActivityAuthorizationInfo().areActivitiesEnabled {
            activity = try? Activity.request(attributes: PloverFocusAttributes(),
                                             content: ActivityContent(state: content, staleDate: staleDate))
        }
    }

    private func end() {
        last = nil
        let ending = Activity<PloverFocusAttributes>.activities
        activity = nil
        for a in ending { Task { await a.end(nil, dismissalPolicy: .immediate) } }
    }
}
