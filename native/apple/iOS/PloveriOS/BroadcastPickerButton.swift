import PloverCore
import ReplayKit
import SwiftUI

/// "Start Broadcast" card: a Plover-styled button that drives the system broadcast picker for our upload extension.
struct BroadcastPickerButton: View {
    @State private var picker = BroadcastPicker()

    var body: some View {
        Button {
            picker.trigger()
        } label: {
            Label("Live Screen Context — Start Broadcast", systemImage: "record.circle")
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(PloverButtonStyle(.brand))
        .background(picker.frame(width: 1, height: 1).opacity(0.01))
        .accessibilityHint("Shares a low-rate screen text summary with your other devices until you stop it in Control Center")
    }
}

/// The system picker can't be restyled, so it sits invisibly behind our button and we tap its inner button.
struct BroadcastPicker: UIViewRepresentable {
    private let view: RPSystemBroadcastPickerView = {
        let picker = RPSystemBroadcastPickerView(frame: CGRect(x: 0, y: 0, width: 44, height: 44))
        picker.preferredExtension = "com.jeffguo.plover.broadcast"
        picker.showsMicrophoneButton = false
        return picker
    }()

    func makeUIView(context: Context) -> RPSystemBroadcastPickerView { view }
    func updateUIView(_ uiView: RPSystemBroadcastPickerView, context: Context) {}

    func trigger() {
        (view.subviews.first { $0 is UIButton } as? UIButton)?.sendActions(for: .touchUpInside)
    }
}
