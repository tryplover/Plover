import ManagedSettings
import ManagedSettingsUI
import PloverCore
import UIKit

/// Plover-styled shield shown over blocked apps and sites.
final class ShieldConfigurationExtension: ShieldConfigurationDataSource {
    override func configuration(shielding application: Application) -> ShieldConfiguration {
        make(name: application.localizedDisplayName)
    }

    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
        make(name: application.localizedDisplayName ?? category.localizedDisplayName)
    }

    override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
        make(name: webDomain.domain)
    }

    override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
        make(name: webDomain.domain ?? category.localizedDisplayName)
    }

    private func make(name: String?) -> ShieldConfiguration {
        let store = SharedAppGroupStore.shared
        let state = store.focusState
        let confirming = store.shieldActionState.confirmingEnd
        let cream = UIColor(red: 0xF3 / 255, green: 0xEE / 255, blue: 0xE1 / 255, alpha: 1)
        let forest = UIColor(red: 0x2F / 255, green: 0x42 / 255, blue: 0x36 / 255, alpha: 1)
        let sage = UIColor(red: 0x5E / 255, green: 0x7F / 255, blue: 0x6B / 255, alpha: 1)

        var subtitle = [state?.taskTitle, state?.remainingSeconds().map { "\(formatCountdown($0)) left" }].compactMap { $0 }.joined(separator: " · ")
        if let name { subtitle = "\(name) is blocked during focus." + (subtitle.isEmpty ? "" : "\n" + subtitle) }
        if confirming { subtitle = "This ends the session on every device." }

        return ShieldConfiguration(
            backgroundBlurStyle: .systemUltraThinMaterialLight,
            backgroundColor: cream,
            icon: Self.buddyIcon,
            title: ShieldConfiguration.Label(text: confirming ? "End focus on all devices?" : "Still on it?", color: forest),
            subtitle: ShieldConfiguration.Label(text: subtitle, color: forest),
            primaryButtonLabel: ShieldConfiguration.Label(text: "Back to work", color: cream),
            primaryButtonBackgroundColor: sage,
            secondaryButtonLabel: ShieldConfiguration.Label(text: confirming ? "Yes, end focus" : "End focus early", color: forest)
        )
    }

    static let buddyIcon: UIImage = UIGraphicsImageRenderer(size: CGSize(width: 120, height: 132)).image { ctx in
        PloverBirdRenderer.draw(in: ctx.cgContext, rect: CGRect(x: 0, y: 0, width: 120, height: 132), state: .nudging, time: 0.6)
    }
}
