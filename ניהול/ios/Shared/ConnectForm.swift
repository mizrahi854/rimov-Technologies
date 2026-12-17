import SwiftUI
import UIKit

/// One paste field for the connection code from RIMOV › הגדרות.
struct ConnectForm: View {
    var onConnected: (Connection) -> Void
    @State private var code = ""
    @State private var error: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("חיבור ל־RIMOV").font(.system(size: 26, weight: .heavy))
            Text("ב־RIMOV פתח הגדרות ← צור טוקן ← העתק את קוד החיבור לאפליקציה, והדבק אותו כאן.")
                .font(.system(size: 15)).foregroundStyle(.secondary)
            TextField("rimov1:…", text: $code, axis: .vertical)
                .font(.system(size: 14, design: .monospaced))
                .environment(\.layoutDirection, .leftToRight)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .lineLimit(3...5)
                .padding(12)
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color(white: 0.78)))
            HStack(spacing: 8) {
                Button("הדבק") { code = UIPasteboard.general.string ?? "" }
                    .buttonStyle(.bordered).tint(.primary)
                Button("חבר") {
                    if let c = ConnectionStore.parse(code: code) {
                        ConnectionStore.save(c)
                        onConnected(c)
                    } else {
                        error = "הקוד לא תקין. העתק אותו שוב ממסך ההגדרות של RIMOV."
                    }
                }
                .buttonStyle(.borderedProminent).tint(.black)
                .disabled(code.isEmpty)
            }
            if let error { Text(error).font(.system(size: 14, weight: .medium)).foregroundStyle(.red) }
        }
        .environment(\.layoutDirection, .rightToLeft)
    }
}
