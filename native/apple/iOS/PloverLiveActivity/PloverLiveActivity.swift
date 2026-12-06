import ActivityKit
import PloverCore
import SwiftUI
import WidgetKit

@main
struct PloverLiveActivityBundle: WidgetBundle {
    var body: some Widget { PloverFocusLiveActivity() }
}

struct PloverFocusLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PloverFocusAttributes.self) { context in
            LockScreenCard(state: context.state)
                .activityBackgroundTint(PloverTokens.forest)
                .activitySystemActionForegroundColor(PloverTokens.cream)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    PloverBuddyView(state: context.state.buddyState).frame(width: 44, height: 48)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.state.taskTitle).font(.headline).lineLimit(1).foregroundStyle(PloverTokens.cream)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Countdown(endsAt: context.state.endsAt).font(.title3.weight(.semibold))
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(statusLine(context.state)).font(.caption).foregroundStyle(PloverTokens.sand)
                }
            } compactLeading: {
                PloverBuddyView(state: context.state.buddyState).frame(width: 22, height: 24)
            } compactTrailing: {
                Countdown(endsAt: context.state.endsAt).frame(maxWidth: 52)
            } minimal: {
                PloverBuddyView(state: context.state.buddyState).frame(width: 22, height: 24)
            }
            .keylineTint(PloverTokens.sage)
        }
    }
}

private struct LockScreenCard: View {
    let state: PloverFocusAttributes.ContentState

    var body: some View {
        HStack(spacing: 14) {
            PloverBuddyView(state: state.buddyState).frame(width: 58, height: 64)
            VStack(alignment: .leading, spacing: 4) {
                Text(state.taskTitle).font(.headline).lineLimit(1).foregroundStyle(PloverTokens.cream)
                Text(statusLine(state)).font(.caption).foregroundStyle(PloverTokens.sand)
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 6) {
                Countdown(endsAt: state.endsAt).font(.title2.weight(.semibold))
                Text(state.blockingMode == .all ? "Block ALL" : "Blocklist")
                    .font(.caption2.weight(.bold))
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(PloverTokens.cream, in: Capsule())
                    .foregroundStyle(PloverTokens.forest)
            }
        }
        .padding(16)
    }
}

/// Ticks on its own — the system animates `timerInterval` text without app updates.
private struct Countdown: View {
    let endsAt: Date?

    var body: some View {
        Group {
            if let endsAt, endsAt > .now {
                Text(timerInterval: Date.now...endsAt, countsDown: true)
            } else {
                Text("Focus")
            }
        }
        .monospacedDigit()
        .multilineTextAlignment(.trailing)
        .foregroundStyle(PloverTokens.cream)
    }
}

private func statusLine(_ state: PloverFocusAttributes.ContentState) -> String {
    let scope = state.blockingMode == .all ? "All screen time blocked" : "Blocklist on"
    let n = state.shieldedDevicesCount
    return "\(scope) · \(n) device\(n == 1 ? "" : "s")"
}
