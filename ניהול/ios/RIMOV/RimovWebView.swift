import SwiftUI
import UIKit
import WebKit

/// RIMOV itself, inside the app. The login cookie persists in the app's web store.
/// Instagram links open the Instagram app; `rimov-app://setup` opens the native connection screen.
struct RimovWebView: UIViewRepresentable {
    let url: URL
    var onOpenSetup: () -> Void
    var onWatch: (URL) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(home: url, onOpenSetup: onOpenSetup, onWatch: onWatch) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = [] // muted autoplay, like Instagram
        config.applicationNameForUserAgent = "RIMOVApp/1.0"
        config.websiteDataStore = .default()
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = .white
        web.scrollView.contentInsetAdjustmentBehavior = .automatic

        let refresh = UIRefreshControl()
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.reload(_:)), for: .valueChanged)
        web.scrollView.refreshControl = refresh

        context.coordinator.web = web
        web.load(URLRequest(url: url))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {
        if context.coordinator.home != url {
            context.coordinator.home = url
            web.load(URLRequest(url: url))
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        var home: URL
        let onOpenSetup: () -> Void
        let onWatch: (URL) -> Void
        weak var web: WKWebView?

        init(home: URL, onOpenSetup: @escaping () -> Void, onWatch: @escaping (URL) -> Void) {
            self.home = home
            self.onOpenSetup = onOpenSetup
            self.onWatch = onWatch
        }

        @objc func reload(_ sender: UIRefreshControl) {
            web?.reload()
            sender.endRefreshing()
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let target = action.request.url else { return decisionHandler(.allow) }
            if target.scheme == "rimov-app" {
                // rimov-app://watch?u=<instagram url>  → in-app Reel viewer
                if target.host == "watch",
                   let raw = URLComponents(url: target, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "u" })?.value,
                   let reel = URL(string: raw), InstagramViewer.isAllowed(reel) {
                    onWatch(reel)
                } else if target.host == "setup" {
                    onOpenSetup()
                }
                return decisionHandler(.cancel)
            }
            // Same origin stays in the app; Instagram posts/Reels open in the in-app viewer;
            // anything else opens outside.
            let sameOrigin = target.host == home.host && target.port == home.port
            let isMainFrame = action.targetFrame?.isMainFrame != false
            if isMainFrame, !sameOrigin, InstagramViewer.isAllowed(target) {
                onWatch(target)
                return decisionHandler(.cancel)
            }
            if isMainFrame, !sameOrigin, target.scheme?.hasPrefix("http") == true {
                UIApplication.shared.open(target)
                return decisionHandler(.cancel)
            }
            decisionHandler(.allow)
        }

        // target="_blank" links
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let u = action.request.url {
                if InstagramViewer.isAllowed(u) { onWatch(u) } else { UIApplication.shared.open(u) }
            }
            return nil
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            let html = """
            <html dir="rtl" lang="he"><meta name="viewport" content="width=device-width,initial-scale=1">
            <body style="font-family:-apple-system;padding:32px;color:#0b0b0b">
            <h2>RIMOV לא זמין כרגע</h2><p style="color:#62625f">בדוק את החיבור לרשת או את כתובת השרת.</p>
            <p><a href="\(home.absoluteString)" style="color:#0b0b0b">נסה שוב</a> · <a href="rimov-app://setup" style="color:#0b0b0b">שנה חיבור</a></p>
            </body></html>
            """
            webView.loadHTMLString(html, baseURL: nil)
        }
    }
}
