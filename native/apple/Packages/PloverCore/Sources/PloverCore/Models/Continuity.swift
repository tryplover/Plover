import CryptoKit
import Foundation

/// `clipboard` / `recentClips[]` in focus-sync-state.schema.json.
public struct ClipboardItem: Codable, Equatable, Sendable, Identifiable {
    public enum Kind: String, Codable, Sendable { case text, url }
    public var id: String
    public var kind: Kind
    public var text: String
    public var url: String?
    public var hash: String
    public var sourceDeviceId: String
    public var sourceDeviceName: String
    public var createdAt: Int

    public init(id: String, kind: Kind, text: String, url: String? = nil, hash: String,
                sourceDeviceId: String, sourceDeviceName: String, createdAt: Int) {
        self.id = id
        self.kind = kind
        self.text = text
        self.url = url
        self.hash = hash
        self.sourceDeviceId = sourceDeviceId
        self.sourceDeviceName = sourceDeviceName
        self.createdAt = createdAt
    }
}

/// `drops[]`: a file parked on the hub, fetched with `GET downloadPath`.
public struct FileDrop: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var filename: String
    public var mimeType: String
    public var sizeBytes: Int
    public var sha256: String
    public var sourceDeviceId: String
    public var sourceDeviceName: String
    public var targetDeviceId: String?
    public var downloadPath: String
    public var createdAt: Int

    public init(id: String, filename: String, mimeType: String, sizeBytes: Int, sha256: String, sourceDeviceId: String,
                sourceDeviceName: String, targetDeviceId: String? = nil, downloadPath: String, createdAt: Int) {
        self.id = id
        self.filename = filename
        self.mimeType = mimeType
        self.sizeBytes = sizeBytes
        self.sha256 = sha256
        self.sourceDeviceId = sourceDeviceId
        self.sourceDeviceName = sourceDeviceName
        self.targetDeviceId = targetDeviceId
        self.downloadPath = downloadPath
        self.createdAt = createdAt
    }
}

/// `handoffs[]`: "open this link on that device" (nil target = every device).
public struct LinkHandoff: Codable, Equatable, Sendable, Identifiable {
    public var id: String
    public var url: String
    public var title: String?
    public var sourceDeviceId: String
    public var sourceDeviceName: String
    public var targetDeviceId: String?
    public var createdAt: Int

    public init(id: String, url: String, title: String? = nil, sourceDeviceId: String, sourceDeviceName: String,
                targetDeviceId: String? = nil, createdAt: Int) {
        self.id = id
        self.url = url
        self.title = title
        self.sourceDeviceId = sourceDeviceId
        self.sourceDeviceName = sourceDeviceName
        self.targetDeviceId = targetDeviceId
        self.createdAt = createdAt
    }

    /// The link, only if it's http(s) — never open other schemes a peer sends.
    public var webURL: URL? { continuityWebURL(url) }
}

/// Port of `extractUrl` in services/sync-hub/server.mjs: the whole (trimmed) text must be one http(s) URL.
public func continuityWebURL(_ text: String) -> URL? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard trimmed.range(of: "^https?://\\S+$", options: [.regularExpression, .caseInsensitive]) != nil,
          let url = URL(string: trimmed), let scheme = url.scheme?.lowercased(),
          scheme == "http" || scheme == "https", url.host?.isEmpty == false
    else { return nil }
    return url
}

/// Port of `sanitizeFilename` in the hub: last path component only, so a peer can't write outside the drop folder.
public func sanitizeDropFilename(_ raw: String) -> String {
    let base = raw.split(whereSeparator: { $0 == "/" || $0 == "\\" }).last.map(String.init) ?? ""
    let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "_.- ()+"))
    let cleaned = String(String.UnicodeScalarView(base.unicodeScalars.map {
        $0.isASCII && allowed.contains($0) ? $0 : "_"
    })).prefix(180)
    return cleaned.isEmpty || cleaned.allSatisfy({ $0 == "." }) ? "file.bin" : String(cleaned)
}

/// Same 16-hex-char SHA-256 prefix the hub stores in `clipboard.hash` — used to drop echoes.
public func clipboardHash(_ text: String) -> String {
    SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined().prefix(16).description
}

public extension FocusSyncState {
    /// Clips, drops and handoffs another device addressed to `deviceId` (or to everyone).
    static func isAddressed(to deviceId: String, source: String, target: String?) -> Bool {
        source != deviceId && (target == nil || target == deviceId)
    }
}
