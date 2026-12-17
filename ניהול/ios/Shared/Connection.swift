import Foundation
import Security

/// Where RIMOV runs and the ingest token. Each target (app, share extension)
/// stores its own copy: the free Apple account has no App Groups to share it.
struct Connection: Equatable {
    var server: URL
    var token: String

    var ingestURL: URL { server.appendingPathComponent("api/ingest") }
}

enum ConnectionStore {
    private static let serverKey = "rimov.server"
    private static let service = "rimov.ingest-token"

    static func load() -> Connection? {
        guard let s = UserDefaults.standard.string(forKey: serverKey), let url = URL(string: migrated(s)),
              let token = readToken() else { return nil }
        if url.absoluteString != s { UserDefaults.standard.set(url.absoluteString, forKey: serverKey) }
        return Connection(server: url, token: token)
    }

    /// RIMOV moved from the old Vercel address to its own domain; old saved addresses follow it.
    private static func migrated(_ s: String) -> String {
        s.replacingOccurrences(of: "://rimov-technologies.vercel.app", with: "://rimov-technologies.com")
    }

    static func save(_ c: Connection) {
        UserDefaults.standard.set(c.server.absoluteString, forKey: serverKey)
        writeToken(c.token)
    }

    static func clear() {
        UserDefaults.standard.removeObject(forKey: serverKey)
        SecItemDelete([kSecClass: kSecClassGenericPassword, kSecAttrService: service] as CFDictionary)
    }

    /// Parses the connection code shown in RIMOV › הגדרות: "rimov1:" + base64url(JSON {"u": server, "t": token}).
    static func parse(code raw: String) -> Connection? {
        let code = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard code.hasPrefix("rimov1:") else { return nil }
        var b64 = String(code.dropFirst(7)).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        guard let data = Data(base64Encoded: b64),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: String],
              let u = obj["u"], let t = obj["t"], let url = URL(string: migrated(u)),
              url.scheme == "https" || url.scheme == "http", t.hasPrefix("rmv_") else { return nil }
        return Connection(server: url, token: t)
    }

    private static func readToken() -> String? {
        var out: AnyObject?
        let q: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: service, kSecReturnData: true]
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }

    private static func writeToken(_ token: String) {
        SecItemDelete([kSecClass: kSecClassGenericPassword, kSecAttrService: service] as CFDictionary)
        let add: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlock,
            kSecValueData: Data(token.utf8),
        ]
        SecItemAdd(add as CFDictionary, nil)
    }
}

/// Sends one shared link to RIMOV's pending queue.
enum Ingest {
    struct Result { let ok: Bool; let message: String; var exists = false }

    static func send(_ text: String, with c: Connection) async -> Result {
        var req = URLRequest(url: c.ingestURL, timeoutInterval: 20)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue("Bearer \(c.token)", forHTTPHeaderField: "Authorization")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["input": text])
        do {
            let (data, _) = try await URLSession.shared.data(for: req)
            let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            let status = json?["status"] as? String ?? "failed"
            let message = json?["message"] as? String ?? "השמירה נכשלה"
            return Result(ok: status == "saved" || status == "exists", message: message, exists: status == "exists")
        } catch {
            return Result(ok: false, message: "אין חיבור ל־RIMOV. הקישור לא נשמר.")
        }
    }
}
