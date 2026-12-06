import FamilyControls
import PloverCore
import SwiftUI

struct ContentView: View {
    var body: some View {
        TabView {
            FocusTab().tabItem { Label("Now", systemImage: "scope") }
            ScreenContextTab().tabItem { Label("Screen Context", systemImage: "text.viewfinder") }
            ContinuityTab().tabItem { Label("Continuity", systemImage: "arrow.left.arrow.right.circle") }
            DevicesTab().tabItem { Label("Devices", systemImage: "ipad.and.iphone") }
        }
        .overlay(alignment: .bottomTrailing) { PiPCornerHost() }
    }
}

/// Cream page with a readable column on iPad and edge-to-edge cards on iPhone.
struct Page<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(title).font(.system(size: 28, weight: .bold)).foregroundStyle(PloverTokens.ink)
                content
            }
            .padding(20)
            .frame(maxWidth: 820)
            .frame(maxWidth: .infinity)
        }
        .background(PloverTokens.bg.ignoresSafeArea())
    }
}

// MARK: - Now / Focus

struct FocusTab: View {
    @EnvironmentObject private var sync: SyncController
    @EnvironmentObject private var screenTime: ScreenTimeManager
    @EnvironmentObject private var pip: PiPBuddyController
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var task = ""
    @State private var minutes = 25
    @State private var mode: BlockingMode = .all
    @State private var picking: PickerTarget?

    enum PickerTarget: String, Identifiable { case allowlist, blocklist; var id: String { rawValue } }

    private var live: Bool { sync.state?.isFocusLive() == true }

    var body: some View {
        Page(title: "Plover") {
            if sizeClass == .regular {
                HStack(alignment: .top, spacing: 16) {
                    buddyCard.frame(maxWidth: 300)
                    VStack(spacing: 16) { controls; screenTimeCard }
                }
            } else {
                buddyCard
                controls
                screenTimeCard
            }
        }
        .sheet(item: $picking) { target in
            NavigationStack {
                FamilyActivityPicker(selection: target == .allowlist ? $screenTime.allowlistSelection : $screenTime.blocklistSelection)
                    .navigationTitle(target == .allowlist ? "Always allowed" : "Blocklist")
                    .toolbar { Button("Done") { picking = nil } }
            }
        }
        .onAppear { if let m = sync.state?.blockingMode { mode = m } }
    }

    private var buddyCard: some View {
        VStack(spacing: 12) {
            PloverBuddyView(state: BuddyAnimationState(focus: sync.state)).frame(height: 180)
            TimelineView(.periodic(from: .now, by: 1)) { _ in
                Text(sync.state?.remainingSeconds().map(formatCountdown) ?? "Ready when you are")
                    .font(.system(size: live ? 40 : 17, weight: .semibold).monospacedDigit())
                    .foregroundStyle(PloverTokens.ink)
            }
            if live, let title = sync.state?.taskTitle { Text(title).foregroundStyle(PloverTokens.inkSecondary) }
        }
        .frame(maxWidth: .infinity)
        .ploverCard()
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 14) {
            if live {
                Button("End focus on all devices") { Task { await sync.endFocus() } }
                    .buttonStyle(PloverButtonStyle(.danger))
                Button { pip.startNow() } label: { Label("Pop Out Corner Pill", systemImage: "pip.exit") }
                    .buttonStyle(PloverButtonStyle(.quiet))
            } else {
                TextField("What are you working on?", text: $task)
                    .padding(12)
                    .background(PloverTokens.bg, in: RoundedRectangle(cornerRadius: PloverTokens.radiusControl))
                Picker("Mode", selection: $mode) {
                    Text("Block ALL Screen Time").tag(BlockingMode.all)
                    Text("Blocklist").tag(BlockingMode.blocklist)
                }
                .pickerStyle(.segmented)
                Picker("Length", selection: $minutes) {
                    ForEach([5, 15, 25, 50], id: \.self) { Text("\($0) min").tag($0) }
                }
                .pickerStyle(.segmented)
                Button {
                    Task { await sync.startFocus(mode: mode, minutes: minutes, task: task) }
                } label: {
                    Label("Lock in on all devices", systemImage: "lock.fill").frame(maxWidth: .infinity)
                }
                .buttonStyle(PloverButtonStyle(.brand))
            }
            if let error = sync.lastError {
                Text(error).font(.footnote).foregroundStyle(PloverTokens.danger)
            }
        }
        .ploverCard()
    }

    private var screenTimeCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Image(systemName: screenTime.shieldActive ? "lock.shield.fill" : "shield")
                    .foregroundStyle(screenTime.shieldActive ? PloverTokens.sage : PloverTokens.inkSecondary)
                Text(screenTime.authorizationText).font(.subheadline.weight(.semibold))
            }
            if ScreenTimeManager.isSimulator {
                Text("SIMULATOR MOCK — shields are simulated").font(.caption.weight(.bold)).foregroundStyle(PloverTokens.amber)
            } else if screenTime.authorization != .approved {
                Button("Allow Screen Time access") { Task { await screenTime.requestAuthorization() } }
                    .buttonStyle(PloverButtonStyle(.brand))
            }
            HStack {
                Button("Allowlist (\(count(screenTime.allowlistSelection)))") { picking = .allowlist }
                Button("Blocklist (\(count(screenTime.blocklistSelection)))") { picking = .blocklist }
            }
            .buttonStyle(PloverButtonStyle(.quiet))
            if let note = screenTime.lastScheduleNote { Text(note).font(.caption).foregroundStyle(PloverTokens.inkSecondary) }
        }
        .ploverCard()
    }

    private func count(_ s: FamilyActivitySelection) -> Int {
        s.applicationTokens.count + s.categoryTokens.count + s.webDomainTokens.count
    }
}

// MARK: - Screen Context

struct ScreenContextTab: View {
    @EnvironmentObject private var model: AppModel
    @EnvironmentObject private var pip: PiPBuddyController

    var body: some View {
        Page(title: "Screen Context") {
            VStack(alignment: .leading, spacing: 10) {
                Text("Live broadcast").font(.headline)
                Text("Reads on-screen text once every 6 seconds, on this device, and shares a one-line summary with your hub. Stop it any time from Control Center.")
                    .font(.subheadline).foregroundStyle(PloverTokens.inkSecondary)
                BroadcastPickerButton()
            }
            .ploverCard()

            VStack(alignment: .leading, spacing: 8) {
                Text("Latest context").font(.headline)
                if let ctx = model.latestContext {
                    Text(ctx.summary).font(.body.weight(.semibold))
                    Text(ctx.ocrSnippet.prefix(240)).font(.caption.monospaced()).foregroundStyle(PloverTokens.inkSecondary)
                    Text("\(ctx.appBundleId ?? "Unknown app") · \(ctx.source.rawValue) · \(Date(timeIntervalSince1970: Double(ctx.capturedAt) / 1000).formatted(date: .omitted, time: .standard))")
                        .font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                } else {
                    Text("Nothing captured yet.").foregroundStyle(PloverTokens.inkSecondary)
                }
            }
            .ploverCard()

            VStack(alignment: .leading, spacing: 10) {
                Toggle("Floating Corner Pill (also on during focus)", isOn: $pip.enabled)
                if pip.armed {
                    Button { pip.startNow() } label: { Label("Pop Out Corner Pill", systemImage: "pip.exit") }
                        .buttonStyle(PloverButtonStyle(.quiet))
                }
                if let note = pip.note { Text(note).font(.caption).foregroundStyle(PloverTokens.inkSecondary) }
            }
            .ploverCard()

            VStack(alignment: .leading, spacing: 6) {
                Text("Shortcuts automation").font(.headline)
                Text("Shortcuts → Automation → App → \"Is Opened\" → Take Screenshot → Capture Plover Screen Context (pass the screenshot and app name).")
                    .font(.subheadline).foregroundStyle(PloverTokens.inkSecondary)
            }
            .ploverCard()

            VStack(alignment: .leading, spacing: 6) {
                Text("Drift log").font(.headline)
                if model.driftEvents.isEmpty {
                    Text("No drift during focus.").foregroundStyle(PloverTokens.inkSecondary)
                }
                ForEach(model.driftEvents) { event in
                    Text("\(Date(timeIntervalSince1970: Double(event.occurredAt) / 1000).formatted(date: .omitted, time: .shortened)) · \(event.thresholdMinutes.map { "\($0) min on distracting apps" } ?? event.eventName)")
                        .font(.subheadline)
                }
            }
            .ploverCard()
        }
    }
}

// MARK: - Devices & Sync

struct DevicesTab: View {
    @EnvironmentObject private var sync: SyncController

    var body: some View {
        Page(title: "Devices & Sync") {
            PloverHubSettingsCard(sync: sync)
            let devices = sync.state?.sortedDevices ?? []
            if devices.isEmpty {
                Text("No devices reporting yet.").foregroundStyle(PloverTokens.inkSecondary).ploverCard()
            }
            ForEach(devices) { PloverDeviceCard(device: $0) }
        }
    }
}
