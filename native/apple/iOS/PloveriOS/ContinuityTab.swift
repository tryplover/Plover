import PhotosUI
import PloverCore
import QuickLook
import SwiftUI
import UniformTypeIdentifiers

/// Incoming Continuity items that outlive the tab view: the latest handoff banner and files already downloaded.
@MainActor
final class ContinuityInbox: ObservableObject {
    @Published var incomingHandoff: LinkHandoff?
    @Published var downloaded: [String: URL] = [:]
}

/// Universal Clipboard, Plover Drop and Link Handoff with the Mac, Windows and other iOS devices via the hub.
struct ContinuityTab: View {
    @EnvironmentObject private var sync: SyncController
    @EnvironmentObject private var inbox: ContinuityInbox
    @Environment(\.openURL) private var openURL
    @State private var target: String?
    @State private var link = ""
    @State private var importing = false
    @State private var photo: PhotosPickerItem?
    @State private var preview: URL?
    @State private var status: String?

    private var others: [DeviceInfo] { (sync.state?.sortedDevices ?? []).filter { $0.deviceId != sync.deviceId } }
    private var targetName: String { others.first { $0.deviceId == target }?.name ?? "all devices" }

    var body: some View {
        Page(title: "Continuity") {
            if let handoff = inbox.incomingHandoff, let url = handoff.webURL {
                HStack {
                    Image(systemName: "link.circle.fill").font(.title2).foregroundStyle(PloverTokens.onBrand)
                    Text("Open link from \(handoff.sourceDeviceName)\n\(handoff.title ?? url.host() ?? url.absoluteString)")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(PloverTokens.onBrand).lineLimit(2)
                    Spacer()
                    Button("Open") { openURL(url); inbox.incomingHandoff = nil }.buttonStyle(.borderedProminent).tint(PloverTokens.forest)
                    Button { inbox.incomingHandoff = nil } label: { Image(systemName: "xmark") }
                        .foregroundStyle(PloverTokens.onBrand).accessibilityLabel("Dismiss")
                }
                .padding(14)
                .background(PloverTokens.sage, in: RoundedRectangle(cornerRadius: PloverTokens.radiusCard))
            }
            clipboardCard
            HStack {
                Text("Send files and links to").font(.headline)
                Spacer()
                Picker("Send files and links to", selection: $target) {
                    Text("All devices").tag(String?.none)
                    ForEach(others) { Text($0.name).tag(Optional($0.deviceId)) }
                }
            }
            .ploverCard()
            dropCard
            handoffCard
            if let status { Text(status).font(.footnote).foregroundStyle(PloverTokens.inkSecondary) }
            if let error = sync.lastError { Text(error).font(.footnote).foregroundStyle(PloverTokens.danger) }
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.item], allowsMultipleSelection: true) { result in
            guard case .success(let urls) = result else { return }
            Task { for url in urls { await send(url, scoped: true) } }
        }
        .onChange(of: photo) { _, item in
            guard let item else { return }
            photo = nil
            Task { await sendPhoto(item) }
        }
        .quickLookPreview($preview)
    }

    // MARK: Universal Clipboard

    private var clipboardCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Universal Clipboard").font(.headline)
            // PasteButton reads the clipboard without iOS's "Allow Paste" prompt.
            PasteButton(payloadType: String.self) { strings in
                Task { @MainActor in
                    guard let text = strings.first, await sync.pushClipboard(text: text) != nil else { return }
                    status = "Clipboard sent to all devices"
                }
            }
            .tint(PloverTokens.sage)
            let clips = sync.state?.recentClips ?? []
            if clips.isEmpty { Text("Nothing copied yet.").foregroundStyle(PloverTokens.inkSecondary) }
            ForEach(clips.prefix(8)) { clip in
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(clip.text).lineLimit(2).font(.subheadline)
                        Text("\(clip.sourceDeviceName) · \(ago(clip.createdAt))").font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                    }
                    Spacer()
                    if let url = continuityWebURL(clip.url ?? clip.text) {
                        Button("Open") { openURL(url) }.buttonStyle(.bordered)
                    }
                    Button("Copy") { UIPasteboard.general.string = clip.text; status = "Copied" }.buttonStyle(.bordered)
                }
            }
        }
        .ploverCard()
    }

    // MARK: Plover Drop

    private var dropCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Plover Drop").font(.headline)
            HStack {
                Button { importing = true } label: { Label("Send File", systemImage: "doc.badge.arrow.up") }
                    .buttonStyle(PloverButtonStyle(.brand))
                PhotosPicker(selection: $photo, matching: .any(of: [.images, .screenshots, .videos])) {
                    Label("Send Photo", systemImage: "photo.badge.arrow.down")
                }
                .buttonStyle(PloverButtonStyle(.quiet))
            }
            let drops = (sync.state?.drops ?? []).filter { sync.isForMe(source: $0.sourceDeviceId, target: $0.targetDeviceId) }
            if drops.isEmpty { Text("No files from your other devices yet.").foregroundStyle(PloverTokens.inkSecondary) }
            ForEach(drops) { drop in
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(drop.filename).font(.subheadline.weight(.semibold)).lineLimit(1)
                        Text("\(ByteCountFormatter.string(fromByteCount: Int64(drop.sizeBytes), countStyle: .file)) · \(drop.sourceDeviceName) · \(ago(drop.createdAt))")
                            .font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                    }
                    Spacer()
                    if let local = inbox.downloaded[drop.id] {
                        Button("Preview") { preview = local }.buttonStyle(.bordered)
                        ShareLink(item: local) { Image(systemName: "square.and.arrow.up") }.buttonStyle(.bordered)
                    } else {
                        Button("Download") { Task { await download(drop) } }.buttonStyle(.bordered)
                    }
                }
            }
        }
        .ploverCard()
    }

    private func send(_ url: URL, scoped: Bool) async {
        let granted = scoped && url.startAccessingSecurityScopedResource()
        defer { if granted { url.stopAccessingSecurityScopedResource() } }
        status = "Sending \(url.lastPathComponent)…"
        if await sync.uploadFile(url: url, targetDeviceId: target) != nil {
            status = "Sent \(url.lastPathComponent) to \(targetName)"
        } else {
            status = nil
        }
    }

    private func sendPhoto(_ item: PhotosPickerItem) async {
        guard let data = try? await item.loadTransferable(type: Data.self) else { return status = "Couldn't read that photo" }
        let ext = item.supportedContentTypes.first?.preferredFilenameExtension ?? "jpg"
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("Photo-\(Date().epochMillis).\(ext)")
        do {
            try data.write(to: file)
        } catch {
            return status = error.localizedDescription
        }
        await send(file, scoped: false)
        try? FileManager.default.removeItem(at: file)
    }

    private func download(_ drop: FileDrop) async {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("Plover Drop/\(drop.id)")
        guard let local = await sync.downloadFile(drop: drop, into: dir) else { return }
        inbox.downloaded[drop.id] = local
        preview = local
    }

    // MARK: Link Handoff

    private var handoffCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Link Handoff").font(.headline)
            HStack {
                TextField("https://…", text: $link)
                    .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .padding(12)
                    .background(PloverTokens.bg, in: RoundedRectangle(cornerRadius: PloverTokens.radiusControl))
                Button("Send Link") {
                    Task {
                        guard await sync.pushHandoff(url: link, targetDeviceId: target) != nil else { return }
                        status = "Link sent to \(targetName)"
                        link = ""
                    }
                }
                .buttonStyle(PloverButtonStyle(.brand))
                .disabled(continuityWebURL(link) == nil)
            }
            let handoffs = (sync.state?.handoffs ?? []).filter { sync.isForMe(source: $0.sourceDeviceId, target: $0.targetDeviceId) }
            ForEach(handoffs.prefix(5)) { handoff in
                if let url = handoff.webURL {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(handoff.title ?? url.absoluteString).font(.subheadline).lineLimit(1)
                            Text("\(handoff.sourceDeviceName) · \(ago(handoff.createdAt))").font(.caption).foregroundStyle(PloverTokens.inkSecondary)
                        }
                        Spacer()
                        Button("Open") { openURL(url) }.buttonStyle(.bordered)
                    }
                }
            }
        }
        .ploverCard()
    }

    private func ago(_ millis: Int) -> String {
        Date(timeIntervalSince1970: Double(millis) / 1000).formatted(.relative(presentation: .named))
    }
}
