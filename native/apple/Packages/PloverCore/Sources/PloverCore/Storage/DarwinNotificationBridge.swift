import Foundation

/// Cross-process pings between the host app and its extensions. Darwin notifications carry no payload:
/// the receiver re-reads `SharedAppGroupStore`.
public enum DarwinNotificationBridge {
    public enum Name: String, CaseIterable, Sendable {
        case broadcastContext = "com.jeffguo.plover.broadcast-context"
        case shieldAction = "com.jeffguo.plover.shield-action"
        case drift = "com.jeffguo.plover.drift"
        case intervalEnded = "com.jeffguo.plover.interval-ended"
    }

    public static func post(_ name: Name) {
        CFNotificationCenterPostNotification(
            CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(name.rawValue as CFString), nil, nil, true
        )
    }

    /// Keep the returned observer alive; the handler runs on the main queue.
    public static func observe(_ name: Name, handler: @escaping @Sendable () -> Void) -> Observer {
        Observer(name: name, handler: handler)
    }

    public final class Observer: @unchecked Sendable {
        let name: Name
        let handler: @Sendable () -> Void

        init(name: Name, handler: @escaping @Sendable () -> Void) {
            self.name = name
            self.handler = handler
            CFNotificationCenterAddObserver(
                CFNotificationCenterGetDarwinNotifyCenter(), Unmanaged.passUnretained(self).toOpaque(),
                { _, observer, _, _, _ in
                    guard let observer else { return }
                    let me = Unmanaged<Observer>.fromOpaque(observer).takeUnretainedValue()
                    DispatchQueue.main.async { me.handler() }
                },
                name.rawValue as CFString, nil, .deliverImmediately
            )
        }

        deinit {
            CFNotificationCenterRemoveObserver(
                CFNotificationCenterGetDarwinNotifyCenter(), Unmanaged.passUnretained(self).toOpaque(),
                CFNotificationName(name.rawValue as CFString), nil
            )
        }
    }
}
