import PloverCore
import SwiftUI

/// Start/stop focus — shared by the menu bar and the floating buddy's popover.
struct CompactFocusView: View {
    @ObservedObject var sync: SyncController
    @Environment(\.openWindow) private var openWindow
    @State private var task = ""
    @State private var minutes = 25
    @State private var mode: BlockingMode = .all

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                PloverBuddyView(state: BuddyAnimationState(focus: sync.state)).frame(width: 56, height: 62)
                VStack(alignment: .leading, spacing: 2) {
                    Text(sync.state?.isFocusLive() == true ? (sync.state?.taskTitle ?? "Focus") : "Plover is resting").font(.headline)
                    TimelineView(.periodic(from: .now, by: 1)) { _ in
                        Text(sync.state?.remainingSeconds().map(formatCountdown) ?? (sync.connected ? "Hub connected" : "Hub offline"))
                            .font(.subheadline.monospacedDigit()).foregroundStyle(PloverTokens.inkSecondary)
                    }
                }
            }
            if sync.state?.isFocusLive() == true {
                Button("End focus on all devices") { Task { await sync.endFocus() } }.buttonStyle(PloverButtonStyle(.danger))
            } else {
                TextField("What are you working on?", text: $task).textFieldStyle(.roundedBorder)
                Picker("", selection: $mode) {
                    Text("Block ALL").tag(BlockingMode.all)
                    Text("Blocklist").tag(BlockingMode.blocklist)
                }
                .pickerStyle(.segmented).labelsHidden()
                Picker("", selection: $minutes) {
                    ForEach([5, 15, 25, 50], id: \.self) { Text("\($0)m").tag($0) }
                }
                .pickerStyle(.segmented).labelsHidden()
                Button("Lock in on all devices") { Task { await sync.startFocus(mode: mode, minutes: minutes, task: task) } }
                    .buttonStyle(PloverButtonStyle(.brand))
            }
            Divider()
            HStack {
                Button("Open dashboard") {
                    NSApp.activate(ignoringOtherApps: true)
                    openWindow(id: "dashboard")
                }
                Spacer()
                Button("Quit") { NSApp.terminate(nil) }
            }
            .buttonStyle(.borderless)
        }
        .padding(16)
        .foregroundStyle(PloverTokens.ink)
        .background(PloverTokens.bg)
    }
}
