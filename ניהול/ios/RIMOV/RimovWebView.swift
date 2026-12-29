import Photos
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
        config.applicationNameForUserAgent = "RIMOVApp/1.2"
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

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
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
            if action.shouldPerformDownload { return decisionHandler(.download) }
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

        // MARK: Downloads: a picture or a film goes to Photos, any other file to the share sheet

        private var files: [ObjectIdentifier: URL] = [:]

        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }

        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                      completionHandler: @escaping (URL?) -> Void) {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            let file = dir.appendingPathComponent(suggestedFilename)
            files[ObjectIdentifier(download)] = file
            completionHandler(file)
        }

        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            files[ObjectIdentifier(download)] = nil
            say("הקובץ לא נשמר", "אפשר לנסות שוב.")
        }

        func downloadDidFinish(_ download: WKDownload) {
            guard let file = files.removeValue(forKey: ObjectIdentifier(download)) else { return }
            let kind = file.pathExtension.lowercased()
            let video = ["mp4", "mov", "m4v"].contains(kind)
            guard video || ["png", "jpg", "jpeg", "heic", "webp"].contains(kind) else { return share(file) }
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                guard status == .authorized || status == .limited else {
                    return DispatchQueue.main.async { self.askForPhotos() }
                }
                PHPhotoLibrary.shared().performChanges({
                    if video { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: file) }
                    else { PHAssetChangeRequest.creationRequestForAssetFromImage(atFileURL: file) }
                }, completionHandler: { ok, _ in
                    DispatchQueue.main.async {
                        if ok { self.say("נשמר בתמונות", nil); try? FileManager.default.removeItem(at: file) } else { self.share(file) }
                    }
                })
            }
        }

        private var top: UIViewController? {
            var vc = web?.window?.rootViewController
            while let next = vc?.presentedViewController { vc = next }
            return vc
        }

        private func say(_ title: String, _ text: String?) {
            let alert = UIAlertController(title: title, message: text, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "סגירה", style: .default))
            top?.present(alert, animated: true)
        }

        private func askForPhotos() {
            let alert = UIAlertController(title: "אין גישה לתמונות", message: "מאשרים ל-RIMOV להוסיף תמונות בהגדרות, ומנסים שוב.", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "פתיחת ההגדרות", style: .default) { _ in
                if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            })
            alert.addAction(UIAlertAction(title: "סגירה", style: .cancel))
            top?.present(alert, animated: true)
        }

        private func share(_ file: URL) {
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web
            top?.present(sheet, animated: true)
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
