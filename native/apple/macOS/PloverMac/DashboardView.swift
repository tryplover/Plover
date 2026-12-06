import PloverCore
import SwiftUI

struct DashboardView: View {
    @EnvironmentObject private var model: MacAppModel

    var body: some View {
        ScrollView {
            HStack(alignment: .top, spacing: 16) {
                VStack(spacing: 16) {
                    CompactFocusView(sync: model.sync).ploverCard()
                    BlockerCard(blocker: model.blocker)
                    ContextCard(monitor: model.context)
                }
                .frame(width: 320)
                VStack(spacing: 16) {
                    ContinuityCard(sync: model.sync, clipboard: model.clipboard, drops: model.drops)
                    USBCard()
                    PloverHubSettingsCard(sync: model.sync)
                    DevicesList(sync: model.sync)
                }
            }
            .padding(20)
        }
        .background(PloverTokens.bg)
        .foregroundStyle(PloverTokens.ink)
    }
}

private struct BlockerCard: View {
    @ObservedObject var blocker: MacScreenTimeBlocker

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("System-wide blocker").font(.headline)
            Text(blocker.statusText).font(.subheadline).foregroundStyle(PloverTokens.inkSecondary)
            Text("Browser tab checks need Automation permission for each browser (asked on first use).")
                .font(.caption).foregroundStyle(PloverTokens.inkSecondary)
        }
        .ploverCard()
    }
}

private struct ContextCard: View {
    @ObservedObject var monitor: MacScreenContextMonitor

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Screen context").font(.headline)
            if !monitor.accessibilityTrusted {
                Button("Allow Accessibility (window titles)") { monitor.requestAccessibility() }.buttonStyle(PloverButtonStyle(.quiet))
            }
            Toggle("Read screen text (ScreenCaptureKit + on-device OCR)", isOn: $monitor.ocrEnabled)
            Toggle("Cloud summary via plover-server", isOn: $monitor.cloudVisionEnabled).disabled(!monitor.ocrEnabled)
            if monitor.cloudVisionEnabled {
                SecureField("plover-server token", text: $monitor.visionToken).textFieldStyle(.roundedBorder)
            }
            if let ctx = monitor.latest {
                Text(ctx.summary ?? ctx.app ?? "—").font(.subheadline.weight(.semibold))
                Text(ctx.source?.rawValue ?? "").font(.caption.monospaced()).foregroundStyle(PloverTokens.inkSecondary)
            }
        }
        .ploverCard()
    }
}

private struct USBCard: View {
    @EnvironmentObject private var model: MacAppModel

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("iPad over USB").font(.headline)
            Toggle("Capture a plugged-in iPad's screen (1 frame / 6 s, OCR on this Mac)", isOn: $model.usbEnabled)
            TextField("Publish as device id", text: $model.usbDeviceId).textFieldStyle(.roundedBorder).disabled(model.usbEnabled)
            Text(model.usbStatus).font(.caption).foregroundStyle(PloverTokens.inkSecondary)
            if let ctx = model.usbLatest { Text(ctx.summary ?? "—").font(.subheadline.weight(.semibold)) }
        }
        .ploverCard()
    }
}

private struct DevicesList: View {
    @ObservedObject var sync: SyncController

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Connected devices").font(.headline)
            let devices = sync.state?.sortedDevices ?? []
            if devices.isEmpty { Text("No devices reporting yet.").foregroundStyle(PloverTokens.inkSecondary) }
            ForEach(devices) { PloverDeviceCard(device: $0) }
        }
    }
}
