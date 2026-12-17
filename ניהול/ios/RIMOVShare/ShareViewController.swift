import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// "RIMOV" in the iOS share sheet: takes the shared Reel link, adds it to the
/// pending queue, shows "נשמר לממתינים" and closes. No need to open the app.
final class ShareViewController: UIViewController {
    private let model = ShareModel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        model.close = { [weak self] in self?.extensionContext?.completeRequest(returningItems: nil) }
        let host = UIHostingController(rootView: ShareView(model: model))
        host.view.backgroundColor = .clear
        addChild(host)
        host.view.frame = view.bounds
        host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(host.view)
        host.didMove(toParent: self)
        Task { await model.start(items: extensionContext?.inputItems as? [NSExtensionItem] ?? []) }
    }
}

@MainActor
final class ShareModel: ObservableObject {
    enum Phase: Equatable { case loading, needsConnection, sending, done(String), exists(String), failed(String), noLink }
    @Published var phase: Phase = .loading
    var close: () -> Void = {}
    private var text = ""

    func start(items: [NSExtensionItem]) async {
        text = await Self.extractText(items)
        guard !text.isEmpty else { phase = .noLink; return }
        guard let c = ConnectionStore.load() else { phase = .needsConnection; return }
        await send(with: c)
    }

    func send(with c: Connection) async {
        phase = .sending
        let r = await Ingest.send(text, with: c)
        if r.ok && r.exists {
            // Already in RIMOV: say so clearly and give time to read it. Nothing was added.
            phase = .exists(r.message)
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            close()
        } else if r.ok {
            phase = .done(r.message)
            try? await Task.sleep(nanoseconds: 1_100_000_000)
            close()
        } else {
            phase = .failed(r.message)
        }
    }

    func reconnect() { phase = .needsConnection }

    func retry() {
        guard let c = ConnectionStore.load() else { phase = .needsConnection; return }
        Task { await send(with: c) }
    }

    /// Instagram shares a URL (sometimes text containing it). Collect both.
    private static func extractText(_ items: [NSExtensionItem]) async -> String {
        var parts: [String] = []
        for item in items {
            for p in item.attachments ?? [] {
                if p.hasItemConformingToTypeIdentifier(UTType.url.identifier),
                   let u = try? await p.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL {
                    parts.append(u.absoluteString)
                } else if p.hasItemConformingToTypeIdentifier(UTType.plainText.identifier),
                          let s = try? await p.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String {
                    parts.append(s)
                }
            }
            if let s = item.attributedContentText?.string, !s.isEmpty { parts.append(s) }
        }
        return parts.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

struct ShareView: View {
    @ObservedObject var model: ShareModel

    var body: some View {
        VStack {
            Spacer()
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Text("RIMOV").font(.system(size: 13, weight: .heavy)).tracking(2)
                    Spacer()
                    Button { model.close() } label: { Image(systemName: "xmark").font(.system(size: 15, weight: .semibold)) }
                        .tint(.primary).accessibilityLabel("סגור")
                }
                content
            }
            .padding(20)
            .frame(maxWidth: 440)
            .background(.background, in: RoundedRectangle(cornerRadius: 18))
            .shadow(color: .black.opacity(0.18), radius: 24, y: 8)
            .padding(16)
        }
        .environment(\.layoutDirection, .rightToLeft)
        .animation(.easeOut(duration: 0.2), value: model.phase)
    }

    @ViewBuilder private var content: some View {
        switch model.phase {
        case .loading, .sending:
            HStack(spacing: 10) { ProgressView(); Text("שומר לממתינים…").font(.system(size: 17, weight: .semibold)) }
        case .done(let msg):
            Label(msg, systemImage: "checkmark.circle.fill").font(.system(size: 18, weight: .bold))
        case .exists(let msg):
            Label(msg, systemImage: "square.on.square.fill")
                .font(.system(size: 18, weight: .bold)).foregroundStyle(.orange)
            Text("לא נוסף שוב.").font(.system(size: 15)).foregroundStyle(.secondary)
        case .failed(let msg):
            Text(msg).font(.system(size: 16, weight: .medium)).foregroundStyle(.red)
            HStack(spacing: 8) {
                Button("נסה שוב") { model.retry() }.buttonStyle(.borderedProminent).tint(.black)
                Button("סגור") { model.close() }.buttonStyle(.bordered).tint(.primary)
            }
            Button("החלף קוד חיבור") { model.reconnect() }
                .font(.system(size: 14, weight: .medium)).tint(.secondary)
        case .noLink:
            Text("לא נמצא קישור לשמירה. באינסטגרם בחר ״העתק קישור״ והוסף אותו ב־RIMOV.").font(.system(size: 16))
        case .needsConnection:
            ConnectForm { c in Task { await model.send(with: c) } }
        }
    }
}
