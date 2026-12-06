import SwiftUI
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif

/// Mirrors extension/src/ui/tokens.css (light-dark pairs).
public enum PloverTokens {
    public static let bg = Color.adaptive(light: 0xF3EEE1, dark: 0x243329)
    public static let surface = Color.adaptive(light: 0xFAF6EC, dark: 0x2F4236)
    public static let ink = Color.adaptive(light: 0x2F4236, dark: 0xF3EEE1)
    public static let inkSecondary = Color.adaptive(light: 0x2F4236, dark: 0xD9CFB4)
    public static let border = Color.adaptive(light: 0xD9CFB4, dark: 0xD9CFB4, darkAlpha: 0.25)
    public static let danger = Color.adaptive(light: 0x9A453C, dark: 0xE7B6AE)
    public static let sage = Color(hex: 0x5E7F6B)
    public static let sand = Color(hex: 0xD9CFB4)
    public static let amber = Color(hex: 0xE3B55B)
    public static let onBrand = Color(hex: 0xF3EEE1)
    public static let forest = Color(hex: 0x2F4236)
    public static let cream = Color(hex: 0xF3EEE1)

    public static let radiusControl: CGFloat = 8
    public static let radiusCard: CGFloat = 14
    public static let radiusPanel: CGFloat = 20
    public static let controlSize: CGFloat = 44
}

public extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255, opacity: alpha)
    }

    static func adaptive(light: UInt32, dark: UInt32, darkAlpha: CGFloat = 1) -> Color {
        func make(_ hex: UInt32, _ a: CGFloat) -> (CGFloat, CGFloat, CGFloat, CGFloat) {
            (CGFloat((hex >> 16) & 0xFF) / 255, CGFloat((hex >> 8) & 0xFF) / 255, CGFloat(hex & 0xFF) / 255, a)
        }
        let l = make(light, 1), d = make(dark, darkAlpha)
        #if canImport(UIKit)
        return Color(UIColor { $0.userInterfaceStyle == .dark
            ? UIColor(red: d.0, green: d.1, blue: d.2, alpha: d.3) : UIColor(red: l.0, green: l.1, blue: l.2, alpha: l.3) })
        #else
        return Color(NSColor(name: nil) { $0.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            ? NSColor(srgbRed: d.0, green: d.1, blue: d.2, alpha: d.3) : NSColor(srgbRed: l.0, green: l.1, blue: l.2, alpha: l.3) })
        #endif
    }
}

public struct PloverCard: ViewModifier {
    public func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(PloverTokens.surface, in: RoundedRectangle(cornerRadius: PloverTokens.radiusCard))
            .overlay(RoundedRectangle(cornerRadius: PloverTokens.radiusCard).stroke(PloverTokens.border))
    }
}

public extension View {
    func ploverCard() -> some View { modifier(PloverCard()) }
}

public struct PloverButtonStyle: ButtonStyle {
    public enum Kind { case brand, quiet, danger }
    let kind: Kind
    public init(_ kind: Kind = .brand) { self.kind = kind }

    public func makeBody(configuration: Configuration) -> some View {
        BodyView(configuration: configuration, kind: kind)
    }

    private struct BodyView: View {
        @Environment(\.isEnabled) private var isEnabled
        let configuration: Configuration
        let kind: Kind

        var body: some View {
            configuration.label
                .font(.system(size: 15, weight: .semibold))
                .padding(.horizontal, 16)
                .frame(minHeight: PloverTokens.controlSize)
                .foregroundStyle(kind == .brand ? PloverTokens.onBrand : kind == .danger ? PloverTokens.danger : PloverTokens.ink)
                .background(kind == .brand ? PloverTokens.sage : .clear, in: RoundedRectangle(cornerRadius: PloverTokens.radiusControl))
                .overlay(RoundedRectangle(cornerRadius: PloverTokens.radiusControl)
                    .stroke(kind == .danger ? PloverTokens.danger : kind == .brand ? PloverTokens.sage : PloverTokens.border))
                .opacity(!isEnabled ? 0.42 : configuration.isPressed ? 0.75 : 1)
                .contentShape(Rectangle())
        }
    }
}

public func formatCountdown(_ seconds: Int) -> String {
    String(format: "%d:%02d", seconds / 60, seconds % 60)
}
