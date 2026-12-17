import AVFoundation
import SwiftUI

@main
struct RIMOVApp: App {
    init() {
        // A media app: video sound plays even when the iPhone's silent switch is on
        // (the default "ambient" session mutes web video in silent mode).
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback)
    }

    var body: some Scene {
        WindowGroup { RootView() }
    }
}

struct RootView: View {
    @State private var connection = ConnectionStore.load()
    @State private var showSetup = false
    @State private var watching: WatchTarget?

    var body: some View {
        Group {
            if let connection {
                RimovWebView(url: connection.server, onOpenSetup: { showSetup = true }, onWatch: { watching = WatchTarget(url: $0) })
                    .ignoresSafeArea(edges: .bottom)
            } else {
                ScrollView { ConnectForm { connection = $0 }.padding(24).padding(.top, 40) }
            }
        }
        .fullScreenCover(item: $watching) { target in
            InstagramViewer(url: target.url) { watching = nil }
        }
        .sheet(isPresented: $showSetup) {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 24) {
                        ConnectForm { c in connection = c; showSetup = false }
                        Button("נתק את האפליקציה", role: .destructive) {
                            ConnectionStore.clear()
                            connection = nil
                            showSetup = false
                        }
                    }
                    .padding(24)
                }
                .toolbar { Button("סגור") { showSetup = false } }
            }
            .environment(\.layoutDirection, .rightToLeft)
        }
    }
}

struct WatchTarget: Identifiable {
    let url: URL
    var id: String { url.absoluteString }
}
