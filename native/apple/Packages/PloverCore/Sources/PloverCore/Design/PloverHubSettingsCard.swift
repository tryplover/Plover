import SwiftUI

/// Hub URL/token editor with Tailscale presets and a connection light.
public struct PloverHubSettingsCard: View {
    @ObservedObject var sync: SyncController
    @State private var url = ""
    @State private var token = ""

    static let presets = [
        ("MacBook Pro", "http://MacBook-Pro-2.local:47821"),
        ("MacBook Pro (Tailscale)", "http://100.97.174.73:47821"),
        ("Local Mac", "http://100.100.242.111:47821"),
        ("localhost", "http://127.0.0.1:47821"),
    ]

    public init(sync: SyncController) {
        self.sync = sync
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Circle().fill(sync.connected ? PloverTokens.sage : PloverTokens.danger).frame(width: 10, height: 10)
                Text(sync.connected ? "Connected to hub" : "Not connected").font(.headline)
                Spacer()
                Text(sync.deviceId).font(.caption.monospaced()).foregroundStyle(PloverTokens.inkSecondary)
            }
            field(TextField("Hub URL", text: $url))
            field(SecureField("Token (optional)", text: $token))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(Self.presets, id: \.1) { name, value in
                        Button(name) { url = value }.buttonStyle(PloverButtonStyle(url == value ? .brand : .quiet))
                    }
                }
            }
            Button("Save & reconnect") { sync.updateConfig(url: url, token: token) }
                .buttonStyle(PloverButtonStyle(.brand))
            if let error = sync.lastError { Text(error).font(.footnote).foregroundStyle(PloverTokens.danger) }
        }
        .foregroundStyle(PloverTokens.ink)
        .ploverCard()
        .onAppear {
            url = sync.config.url
            token = sync.config.token ?? ""
        }
    }

    private func field(_ view: some View) -> some View {
        view
            .textFieldStyle(.plain)
            .autocorrectionDisabled()
        #if os(iOS)
            .textInputAutocapitalization(.never)
        #endif
            .padding(12)
            .background(PloverTokens.bg, in: RoundedRectangle(cornerRadius: PloverTokens.radiusControl))
    }
}
