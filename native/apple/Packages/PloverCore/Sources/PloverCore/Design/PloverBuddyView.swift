import SwiftUI

/// The Plover bird, animated per `BuddyAnimationState` (static pose when Reduce Motion is on).
public struct PloverBuddyView: View {
    let state: BuddyAnimationState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stateStart = Date()

    public init(state: BuddyAnimationState) {
        self.state = state
    }

    public var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: reduceMotion)) { timeline in
            Canvas { ctx, size in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let elapsed = timeline.date.timeIntervalSince(stateStart)
                ctx.withCGContext { cg in
                    PloverBirdRenderer.draw(in: cg, rect: CGRect(origin: .zero, size: size), state: state,
                                            time: t, stateElapsed: elapsed, reduceMotion: reduceMotion)
                }
            }
        }
        .aspectRatio(PloverBirdRenderer.viewBox.width / PloverBirdRenderer.viewBox.height, contentMode: .fit)
        .accessibilityElement()
        .accessibilityLabel(state.accessibilityLabel)
        .onChange(of: state) { stateStart = Date() }
    }
}

public extension BuddyAnimationState {
    init(focus state: FocusSyncState?, shieldActive: Bool = false) {
        if shieldActive { self = .nudging }
        else if state?.isFocusLive() == true { self = .focus }
        else { self = .idle }
    }
}
