import AppKit
import PloverCore
import SwiftUI

/// Dashboard section for Universal Clipboard, Plover Drop and Link Handoff.
struct ContinuityCard: View {
    @ObservedObject var sync: SyncController
    @ObservedObject var clipboard: MacClipboardSync
    @ObservedObject var drops: MacDropManager
    @State private var target: String?
    @State private var link = ""
    @State private var dropTargeted = false

    private var others: [DeviceInfo] { (sync.state?.sortedDevices ?? []).filter { $0.deviceId != sync.deviceId } }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Continuity").font(.headline)
            if let handoff = drops.pendingHandoff, let url = handoff.webURL {
                HStack {
                    Image(systemName: "link.circle.fill")
                    Text("\(handoff.sourceDeviceName): \(handoff.title ?? url.absoluteString)").lineLimit(1)
                    Spacer()
                    Button("Open") { NSWorkspace.shared.open(url); drops.dismissHandoff() }
                    Button("Dismiss") { drops.dismissHandoff() }
                }
                .padding(10)
                .foregroundStyle(PloverTokens.onBrand)
                .background(PloverTokens.sage, in: RoundedRectangle(cornerRadius: PloverTokens.radiusControl))
            }

            Toggle("Universal Clipboard (Cmd+C here, Cmd+V on your other devices)", isOn: $clipboard.enabled)
            ForEach((sync.state?.recentClips ?? []).prefix(5)) { clip in
                HStack {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(clip.text).lineLimit(1)
                        Text(clip.sourceDeviceName).font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                    }
                    Spacer()
                    if let url = continuityWebURL(clip.url ?? clip.text) { Button("Open") { NSWorkspace.shared.open(url) } }
                    Button("Copy") {
                        NSPasteboard.general.clearContents()
                        NSPasteboard.general.setString(clip.text, forType: .string)
                    }
                }
            }

            Divider()
            Picker("Send to", selection: $target) {
                Text("All devices").tag(String?.none)
                ForEach(others) { Text($0.name).tag(Optional($0.deviceId)) }
            }
            Text(dropTargeted ? "Release to send" : "Drop files here — or on the floating Plover")
                .frame(maxWidth: .infinity, minHeight: 64)
                .foregroundStyle(PloverTokens.inkSecondary)
                .background(dropTargeted ? PloverTokens.sage.opacity(0.15) : .clear)
                .overlay(RoundedRectangle(cornerRadius: PloverTokens.radiusControl)
                    .stroke(style: StrokeStyle(lineWidth: 1.5, dash: [6])).foregroundStyle(PloverTokens.border))
                .onDrop(of: [.fileURL], isTargeted: $dropTargeted) { drops.accept($0, to: target) }
            HStack {
                Button("Pick File…") { pickFiles() }
                Button("Open Plover Drop Folder") {
                    try? FileManager.default.createDirectory(at: drops.folder, withIntermediateDirectories: true)
                    NSWorkspace.shared.open(drops.folder)
                }
                if let status = drops.status { Text(status).font(.caption).foregroundStyle(PloverTokens.inkSecondary) }
            }
            ForEach(drops.received.prefix(6)) { item in
                HStack {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(item.file.lastPathComponent).lineLimit(1)
                        Text("from \(item.drop.sourceDeviceName)").font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                    }
                    Spacer()
                    Button("Reveal in Finder") { NSWorkspace.shared.activateFileViewerSelecting([item.file]) }
                    Button("Open") { NSWorkspace.shared.open(item.file) }
                }
            }

            Divider()
            HStack {
                TextField("Send a link (https://…)", text: $link).textFieldStyle(.roundedBorder)
                Button("Send Link") {
                    Task { if await sync.pushHandoff(url: link, targetDeviceId: target) != nil { link = "" } }
                }
                .disabled(continuityWebURL(link) == nil)
            }
            Toggle("Open links from other devices automatically", isOn: $drops.autoOpenLinks)
        }
        .ploverCard()
    }

    private func pickFiles() {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = true
        panel.canChooseDirectories = false
        guard panel.runModal() == .OK else { return }
        Task { await drops.send(panel.urls, to: target) }
    }
}
