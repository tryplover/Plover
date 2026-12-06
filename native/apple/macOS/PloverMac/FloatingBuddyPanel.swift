import AppKit
import PloverCore
import SwiftUI

/// Always-on-top buddy that floats over every Space and full-screen app. Drag to move (snaps to the nearest
/// corner); click for the compact focus popover; drop files on it to send them with Plover Drop.
@MainActor
final class FloatingBuddyPanel {
    private let panel: NSPanel
    private let popover = NSPopover()
    private let size = CGSize(width: 96, height: 105)
    private var dragStart: (mouse: NSPoint, origin: NSPoint)?

    init(sync: SyncController, drops: MacDropManager) {
        panel = NSPanel(contentRect: CGRect(origin: .zero, size: size), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        popover.behavior = .transient
        popover.contentViewController = NSHostingController(rootView: CompactFocusView(sync: sync).frame(width: 300))

        let host = NSHostingView(rootView: FloatingBuddyView(
            sync: sync,
            drops: drops,
            onTap: { [weak self] in self?.togglePopover() },
            onDrag: { [weak self] ended in self?.drag(ended: ended) }
        ))
        panel.contentView = host
        snap(to: CGPoint(x: CGFloat.greatestFiniteMagnitude, y: 0), animate: false)
        panel.orderFrontRegardless()
    }

    private func togglePopover() {
        if popover.isShown { return popover.performClose(nil) }
        guard let view = panel.contentView else { return }
        NSApp.activate(ignoringOtherApps: true)
        popover.show(relativeTo: view.bounds, of: view, preferredEdge: .minY)
    }

    private func drag(ended: Bool) {
        let mouse = NSEvent.mouseLocation
        guard let start = dragStart else {
            dragStart = (mouse, panel.frame.origin)
            return
        }
        if ended {
            dragStart = nil
            snap(to: CGPoint(x: panel.frame.midX, y: panel.frame.midY), animate: true)
        } else {
            panel.setFrameOrigin(NSPoint(x: start.origin.x + mouse.x - start.mouse.x, y: start.origin.y + mouse.y - start.mouse.y))
        }
    }

    private func snap(to point: CGPoint, animate: Bool) {
        let screen = NSScreen.screens.first { $0.frame.contains(point) } ?? NSScreen.main ?? NSScreen.screens[0]
        let area = screen.visibleFrame.insetBy(dx: 16, dy: 16)
        let x = point.x < area.midX ? area.minX : area.maxX - size.width
        let y = point.y < area.midY ? area.minY : area.maxY - size.height
        panel.setFrame(CGRect(origin: CGPoint(x: x, y: y), size: size), display: true, animate: animate)
    }
}

private struct FloatingBuddyView: View {
    @ObservedObject var sync: SyncController
    let drops: MacDropManager
    let onTap: () -> Void
    let onDrag: (_ ended: Bool) -> Void
    @State private var targeted = false
    @State private var celebrating = false

    var body: some View {
        PloverBuddyView(state: celebrating ? .celebrating : targeted ? .nudging : BuddyAnimationState(focus: sync.state))
            .contentShape(Rectangle())
            .onDrop(of: [.fileURL], isTargeted: $targeted) { providers in
                drops.accept(providers) { sent in
                    guard sent else { return }
                    celebrating = true
                    Task { try? await Task.sleep(for: .seconds(2.5)); celebrating = false }
                }
            }
            .gesture(
                DragGesture(minimumDistance: 3, coordinateSpace: .global)
                    .onChanged { _ in onDrag(false) }
                    .onEnded { _ in onDrag(true) }
            )
            .onTapGesture(perform: onTap)
    }
}
