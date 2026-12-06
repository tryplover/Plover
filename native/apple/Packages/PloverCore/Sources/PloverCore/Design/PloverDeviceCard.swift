import SwiftUI

/// One hub device with its shield state and live screen context.
public struct PloverDeviceCard: View {
    let device: DeviceInfo

    public init(device: DeviceInfo) {
        self.device = device
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Image(systemName: icon)
                Text(device.name).font(.headline)
                Spacer()
                Text(device.shieldActive ? "SHIELD" : device.online ? "Online" : "Stale")
                    .font(.caption.weight(.bold))
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .foregroundStyle(device.shieldActive ? PloverTokens.onBrand : PloverTokens.ink)
                    .background(device.shieldActive ? PloverTokens.sage : .clear, in: Capsule())
                    .overlay(Capsule().stroke(PloverTokens.border))
            }
            if let ctx = device.screenContext {
                Text([ctx.app, ctx.title, ctx.summary ?? ctx.ocrSnippet].compactMap { $0 }.joined(separator: " · "))
                    .font(.subheadline).lineLimit(3)
                if let source = ctx.source {
                    Text("source: \(source.rawValue)").font(.caption.monospaced()).foregroundStyle(PloverTokens.inkSecondary)
                }
            } else {
                Text("No screen context yet").font(.subheadline).foregroundStyle(PloverTokens.inkSecondary)
            }
        }
        .foregroundStyle(PloverTokens.ink)
        .ploverCard()
    }

    private var icon: String {
        switch device.platform {
        case .macos: "laptopcomputer"
        case .ipados: "ipad"
        case .ios: "iphone"
        case .windows: "pc"
        case .chrome: "globe"
        }
    }
}

public extension FocusSyncState {
    var sortedDevices: [DeviceInfo] { devices.values.sorted { $0.name < $1.name } }
}
