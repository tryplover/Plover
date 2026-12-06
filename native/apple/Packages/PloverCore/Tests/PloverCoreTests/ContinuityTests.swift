import XCTest
@testable import PloverCore

final class ContinuityTests: XCTestCase {
    /// Shapes produced by pushClipboard / saveDrop / pushHandoff in services/sync-hub/server.mjs.
    static let clip = #"{"id":"c1","kind":"url","text":"https://a.dev/x","url":"https://a.dev/x","hash":"0123456789abcdef","sourceDeviceId":"win-1","sourceDeviceName":"Dell Windows","createdAt":5}"#
    static let drop = #"{"id":"d1","filename":"notes.pdf","mimeType":"application/pdf","sizeBytes":3,"sha256":"ab","sourceDeviceId":"mac-1","sourceDeviceName":"MacBook","targetDeviceId":null,"downloadPath":"/v1/files/d1","createdAt":6}"#
    static let handoff = #"{"id":"h1","url":"https://example.com/","title":null,"sourceDeviceId":"ios-1","sourceDeviceName":"iPhone","targetDeviceId":"mac-1","createdAt":7}"#

    func testDecodesContinuityFieldsOnState() throws {
        let json = FocusSyncStateTests.hubJSON.replacingOccurrences(
            of: #""clipboard": null, "recentClips": [], "drops": [], "handoffs": []"#,
            with: #""clipboard": \#(Self.clip), "recentClips": [\#(Self.clip)], "drops": [\#(Self.drop)], "handoffs": [\#(Self.handoff)]"#
        )
        let state = try JSONDecoder().decode(FocusSyncState.self, from: Data(json.utf8))
        XCTAssertEqual(state.clipboard?.kind, .url)
        XCTAssertEqual(state.recentClips.first?.sourceDeviceName, "Dell Windows")
        XCTAssertEqual(state.drops.first?.downloadPath, "/v1/files/d1")
        XCTAssertNil(state.drops.first?.targetDeviceId)
        XCTAssertEqual(state.handoffs.first?.webURL?.host, "example.com")
        XCTAssertEqual(try JSONDecoder().decode(FocusSyncState.self, from: JSONEncoder().encode(state)), state)
    }

    func testOlderOrMalformedContinuityFieldsDefaultToEmpty() throws {
        let json = FocusSyncStateTests.hubJSON.replacingOccurrences(
            of: #""clipboard": null, "recentClips": [], "drops": [], "handoffs": [],"#,
            with: #""drops": [{"id": 1}],"#
        )
        let state = try JSONDecoder().decode(FocusSyncState.self, from: Data(json.utf8))
        XCTAssertNil(state.clipboard)
        XCTAssertEqual(state.recentClips, [])
        XCTAssertEqual(state.drops, [])
        XCTAssertTrue(state.focusActive)
    }

    func testParsesSSEEvents() {
        XCTAssertEqual(SyncEvent.parse(event: "clipboard", data: " " + Self.clip).map { if case .clipboard(let c) = $0 { c.id } else { "" } }, "c1")
        guard case .file(let d)? = SyncEvent.parse(event: "file", data: Self.drop) else { return XCTFail("file") }
        XCTAssertEqual(d.filename, "notes.pdf")
        guard case .handoff(let h)? = SyncEvent.parse(event: "handoff", data: Self.handoff) else { return XCTFail("handoff") }
        XCTAssertEqual(h.targetDeviceId, "mac-1")
        XCTAssertNil(SyncEvent.parse(event: "ping", data: "{}"))
        XCTAssertNil(SyncEvent.parse(event: "clipboard", data: "not json"))
    }

    func testOnlyHttpAndHttpsLinksAreAccepted() {
        XCTAssertEqual(continuityWebURL("  https://example.com/a?b=1 \n")?.absoluteString, "https://example.com/a?b=1")
        XCTAssertNotNil(continuityWebURL("HTTP://example.com"))
        for bad in ["javascript:alert(1)", "file:///etc/passwd", "ftp://x.com", "example.com", "https://a.com b", "https://", "plover://x", ""] {
            XCTAssertNil(continuityWebURL(bad), bad)
        }
        let evil = LinkHandoff(id: "h", url: "javascript:alert(1)", sourceDeviceId: "a", sourceDeviceName: "A", createdAt: 0)
        XCTAssertNil(evil.webURL)
    }

    func testFilenameSanitizingBlocksTraversal() {
        XCTAssertEqual(sanitizeDropFilename("../../etc/passwd"), "passwd")
        XCTAssertEqual(sanitizeDropFilename(#"..\..\Windows\win.ini"#), "win.ini")
        XCTAssertEqual(sanitizeDropFilename(".."), "file.bin")
        XCTAssertEqual(sanitizeDropFilename("../"), "file.bin")
        XCTAssertEqual(sanitizeDropFilename(""), "file.bin")
        XCTAssertEqual(sanitizeDropFilename("My Notes (v2)+final.pdf"), "My Notes (v2)+final.pdf")
        XCTAssertEqual(sanitizeDropFilename("résumé:1.pdf"), "r_sum__1.pdf")
        XCTAssertEqual(sanitizeDropFilename(String(repeating: "a", count: 300)).count, 180)
    }

    func testClipboardHashMatchesHub() {
        // node -e 'crypto.createHash("sha256").update(s).digest("hex").slice(0,16)'
        XCTAssertEqual(clipboardHash("hello plover"), "47a9aeaa5ba6a4d3")
        XCTAssertEqual(clipboardHash("héllo 🐦"), "4e82d3a2d5a43840")
    }

    func testAddressing() {
        XCTAssertTrue(FocusSyncState.isAddressed(to: "mac-1", source: "win-1", target: nil))
        XCTAssertTrue(FocusSyncState.isAddressed(to: "mac-1", source: "win-1", target: "mac-1"))
        XCTAssertFalse(FocusSyncState.isAddressed(to: "mac-1", source: "win-1", target: "ios-1"))
        XCTAssertFalse(FocusSyncState.isAddressed(to: "mac-1", source: "mac-1", target: nil), "own echo")
    }
}
