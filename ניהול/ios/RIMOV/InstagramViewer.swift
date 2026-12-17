import SwiftUI
import UIKit
import WebKit

/// Watches a Reel inside RIMOV: Instagram's own mobile page in an in-app viewer.
/// The page itself plays the video. If Instagram asks, you log into Instagram here
/// once (on Instagram's page); the session stays in this app's web store.
/// RIMOV does not read the page, its cookies or anything typed into it.
struct InstagramViewer: View {
    let url: URL
    var onClose: () -> Void

    var body: some View {
        ZStack(alignment: .topLeading) {
            Color.black.ignoresSafeArea()
            InstagramPage(url: Self.watchURL(url)).ignoresSafeArea(edges: .bottom)
            Button(action: onClose) {
                Image(systemName: "xmark")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 40, height: 40)
                    .background(.black.opacity(0.6), in: Circle())
            }
            .accessibilityLabel("סגור")
            .padding(.leading, 12)
            .padding(.top, 52)
        }
    }

    /// Only Instagram content links are accepted; "?l=1" skips the "open the app" screen.
    static func watchURL(_ u: URL) -> URL {
        var c = URLComponents(url: u, resolvingAgainstBaseURL: false) ?? URLComponents()
        c.scheme = "https"
        c.host = "www.instagram.com"
        c.queryItems = [URLQueryItem(name: "l", value: "1")]
        c.fragment = nil
        return c.url ?? u
    }

    static func isAllowed(_ u: URL) -> Bool {
        guard let host = u.host?.lowercased() else { return false }
        let okHost = host == "instagram.com" || host == "www.instagram.com" || host == "m.instagram.com"
        let segs = u.path.split(separator: "/").map(String.init)
        let okPath = segs.count >= 2 && ["p", "reel", "reels", "tv"].contains(segs[segs.count >= 3 ? segs.count - 2 : 0])
        return okHost && okPath
    }
}

private struct InstagramPage: UIViewRepresentable {
    let url: URL

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()
        // Instagram's page starts Reels muted. Turn the sound on once per video when it
        // starts playing; the page's own mute button still works after that.
        let unmute = """
        document.addEventListener('playing', function (e) {
          var v = e.target;
          if (!(v instanceof HTMLVideoElement) || v.dataset.rimovSound) return;
          v.dataset.rimovSound = '1';
          v.muted = false;
          v.volume = 1;
        }, true);
        """
        config.userContentController.addUserScript(
            WKUserScript(source: unmute, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = .black
        web.allowsBackForwardNavigationGestures = true
        web.load(URLRequest(url: url))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let u = action.request.url, let scheme = u.scheme else { return decisionHandler(.cancel) }
            // Stay on the web: http(s) and Instagram/Facebook pages (login, consent) are fine here.
            if scheme == "https" || scheme == "http" || scheme == "about" || scheme == "blob" { return decisionHandler(.allow) }
            // "Open the app" buttons (instagram://…) only when the user taps them.
            if action.navigationType == .linkActivated { UIApplication.shared.open(u) }
            decisionHandler(.cancel)
        }
    }
}
