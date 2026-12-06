import CoreGraphics
import XCTest
@testable import PloverCore

final class FocusSyncStateTests: XCTestCase {
    /// Same shape `createInitialState` + `upsertDevice` produce in services/sync-hub/server.mjs.
    static let hubJSON = """
    {
      "version": 1, "revision": 7, "updatedAt": 1765000000000, "updatedBy": "web-dashboard",
      "focusActive": true, "blockingMode": "blocklist", "startedAt": 1765000000000, "endsAt": 1765001500000,
      "taskTitle": "Ship PloverCore", "stepTitle": null,
      "blockedDomains": ["youtube.com", "reddit.com"], "allowlistedApps": ["com.apple.dt.Xcode"],
      "peeks": {"reddit.com": 1765000300000},
      "clipboard": null, "recentClips": [], "drops": [], "handoffs": [],
      "devices": {
        "ipad-1": {
          "deviceId": "ipad-1", "name": "iPad Air", "platform": "ipados", "online": true,
          "lastSeen": 1765000000000, "shieldActive": true, "blockingCapability": "family-controls",
          "screenContext": {
            "app": "com.google.ios.youtube", "title": null, "urlHost": null, "ocrSnippet": "Up next",
            "summary": "YouTube · looks like youtube", "source": "replaykit-ocr", "confidence": null,
            "capturedAt": 1765000000000
          }
        },
        "win-1": {
          "deviceId": "win-1", "name": "Desktop", "platform": "windows", "online": false,
          "lastSeen": 1, "shieldActive": false, "blockingCapability": null,
          "screenContext": {"source": "some-future-source", "capturedAt": 5}
        }
      }
    }
    """

    func testDecodesHubStateAndRoundTrips() throws {
        let state = try JSONDecoder().decode(FocusSyncState.self, from: Data(Self.hubJSON.utf8))
        XCTAssertEqual(state.blockingMode, .blocklist)
        XCTAssertEqual(state.devices["ipad-1"]?.screenContext?.source, .replaykitOCR)
        XCTAssertNil(state.devices["win-1"]?.screenContext?.source, "unknown source must not fail decoding")
        let again = try JSONDecoder().decode(FocusSyncState.self, from: JSONEncoder().encode(state))
        XCTAssertEqual(state, again)
    }

    func testEncodedStateHasEverySchemaRequiredKey() throws {
        let schemaURL = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().appendingPathComponent("../../../../../../shared/sync-protocol/focus-sync-state.schema.json")
        let schema = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: schemaURL)) as? [String: Any])
        let properties = try XCTUnwrap(schema["properties"] as? [String: Any])
        let deviceSchema = try XCTUnwrap(((properties["devices"] as? [String: Any])?["additionalProperties"]) as? [String: Any])
        let sources = ((((deviceSchema["properties"] as? [String: Any])?["screenContext"] as? [String: Any])?["properties"]
            as? [String: Any])?["source"] as? [String: Any])?["enum"] as? [Any]

        let state = try JSONDecoder().decode(FocusSyncState.self, from: Data(Self.hubJSON.utf8))
        let encoded = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(state)) as? [String: Any])
        for key in try XCTUnwrap(schema["required"] as? [String]) { XCTAssertNotNil(encoded[key], key) }
        let device = try XCTUnwrap((encoded["devices"] as? [String: Any])?["ipad-1"] as? [String: Any])
        for key in try XCTUnwrap(deviceSchema["required"] as? [String]) { XCTAssertNotNil(device[key], key) }
        XCTAssertEqual(Set(ScreenContextSource.allCases.map(\.rawValue)), Set(sources?.compactMap { $0 as? String } ?? []))
    }

    func testPatchOmitsUnsetFields() throws {
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(FocusSyncPatch(focusActive: false))) as? [String: Any])
        XCTAssertEqual(json.count, 1)
        XCTAssertEqual(json["focusActive"] as? Bool, false)
    }

    func testNormalizeDomainMatchesHub() {
        let cases: [(String, String?)] = [
            ("yt", "youtube.com"), ("  IG ", "instagram.com"), ("https://www.Reddit.com/r/swift?x=1", "reddit.com"),
            ("news.ycombinator.com:443/item", "news.ycombinator.com"), ("netflix", "netflix.com"),
            ("", nil), ("not a domain!", nil), ("x", "x.com"), ("example.c", nil),
        ]
        for (input, expected) in cases { XCTAssertEqual(normalizeDomain(input), expected, input) }
    }
}

final class BlockingPolicyTests: XCTestCase {
    let now = 1_000_000

    func state(_ mode: BlockingMode, active: Bool = true, endsAt: Int? = 2_000_000, peeks: [String: Int] = [:]) -> FocusSyncState {
        FocusSyncState(focusActive: active, blockingMode: mode, endsAt: endsAt,
                       blockedDomains: ["youtube.com", "reddit.com", "discord.com"],
                       allowlistedApps: ["com.apple.dt.Xcode", "com.google.Chrome"], peeks: peeks)
    }

    func testAllModeBlocksEverythingButAllowlistAndSystem() {
        let s = state(.all)
        XCTAssertTrue(BlockingPolicy.decision(bundleId: "com.spotify.client", state: s, now: now).isBlocked)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.apple.dt.Xcode", state: s, now: now), .allow)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.apple.finder", state: s, now: now), .allow)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.jeffguo.plover.mac", state: s, now: now), .allow)
        // An allowlisted browser still can't open a blocked site.
        XCTAssertTrue(BlockingPolicy.decision(bundleId: "com.google.Chrome", domain: "m.youtube.com", state: s, now: now).isBlocked)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.google.Chrome", domain: "github.com", state: s, now: now), .allow)
    }

    func testBlocklistModeBlocksDomainsAndNamedAppsWithPeeks() {
        let s = state(.blocklist, peeks: ["reddit.com": now + 60_000, "discord.com": now - 1])
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.spotify.client", appName: "Spotify", state: s, now: now), .allow)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.google.Chrome", domain: "www.youtube.com", state: s, now: now),
                       .block(reason: "youtube.com"))
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.google.Chrome", domain: "reddit.com", state: s, now: now), .allow)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.hnc.Discord", appName: "Discord", state: s, now: now),
                       .block(reason: "discord.com"), "expired peek no longer exempts")
        XCTAssertEqual(BlockingPolicy.activeBlockedDomains(state: s, now: now), ["youtube.com", "discord.com"])
        XCTAssertEqual(BlockingPolicy.activeBlockedDomains(state: s, now: now, cap: 1), ["youtube.com"])
    }

    func testNothingBlockedWhenFocusOffOrExpired() {
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.spotify.client", state: state(.all, active: false), now: now), .allow)
        XCTAssertEqual(BlockingPolicy.decision(bundleId: "com.spotify.client", state: state(.all, endsAt: now - 1), now: now), .allow)
    }
}

final class ScreenContextTests: XCTestCase {
    func testSummarizeFlagsDistraction() {
        let s = ScreenContextExtractor.summarizeLocally(
            ocrText: "YouTube\nRecommended videos for you\nUp next autoplay autoplay", appName: "Safari", windowTitle: nil)
        XCTAssertTrue(s.isDistracting)
        XCTAssertEqual(s.matchedDistraction, "youtube")
        XCTAssertEqual(s.heading, "Recommended videos for you")
        XCTAssertEqual(s.keywords.first, "autoplay")
        XCTAssertTrue(s.summary.hasPrefix("Safari — Recommended videos for you"))
    }

    func testSummarizeRecognisesWork() {
        let s = ScreenContextExtractor.summarizeLocally(
            ocrText: "import SwiftUI\nfunc body\nBuild Succeeded", appName: "Xcode", windowTitle: "PloverCore — FocusSyncState.swift")
        XCTAssertFalse(s.isDistracting)
        XCTAssertEqual(s.heading, "PloverCore — FocusSyncState.swift")
        XCTAssertTrue(s.summary.hasSuffix("looks like work"))
    }

    func testWorkOutweighsDistractionMention() {
        let s = ScreenContextExtractor.summarizeLocally(
            ocrText: "github pull request: embed youtube player\nimport Foundation", appName: "Xcode", windowTitle: nil)
        XCTAssertFalse(s.isDistracting)
    }

    func testBirdRendersEveryStateWithoutCrashing() throws {
        let ctx = try XCTUnwrap(CGContext(data: nil, width: 128, height: 140, bitsPerComponent: 8, bytesPerRow: 0,
                                          space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        for state in BuddyAnimationState.allCases {
            PloverBirdRenderer.draw(in: ctx, rect: CGRect(x: 0, y: 0, width: 128, height: 140), state: state, time: 1.3, stateElapsed: 0.5, flipped: true)
        }
        XCTAssertNotNil(ctx.makeImage())
        XCTAssertEqual(PloverBirdRenderer.keyframes(0.2, period: 1, [(0, 0), (0.4, -38), (1, 0)]), -19, accuracy: 0.001)
    }
}

final class SharedAppGroupStoreTests: XCTestCase {
    func makeStore() -> (SharedAppGroupStore, URL, String) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("plover-store-\(UUID().uuidString)")
        let suite = "plover.tests.\(UUID().uuidString)"
        return (SharedAppGroupStore(suiteName: suite, directory: dir), dir, suite)
    }

    func testPersistsEveryValueAcrossInstances() {
        let (store, dir, suite) = makeStore()
        let state = FocusSyncState(revision: 3, focusActive: true, taskTitle: "Essay")
        store.focusState = state
        store.hubConfig = HubConfig(url: "http://10.0.0.2:47821", token: "t", deviceId: "ipad-abc")
        store.latestBroadcastContext = LatestBroadcastContext(capturedAt: 1, ocrSnippet: "hi", appBundleId: nil, summary: "s", source: .replaykitOCR)
        store.shieldActionState = ShieldActionState(confirmingEnd: true, endRequestedAt: 9)
        for i in 0..<60 { store.appendDriftEvent(DriftEvent(occurredAt: i, eventName: "drift.2m", thresholdMinutes: 2)) }

        let reopened = SharedAppGroupStore(suiteName: suite, directory: dir)
        XCTAssertEqual(reopened.focusState, state)
        XCTAssertEqual(reopened.hubConfig?.deviceId, "ipad-abc")
        XCTAssertEqual(reopened.latestBroadcastContext?.summary, "s")
        XCTAssertEqual(reopened.shieldActionState, ShieldActionState(confirmingEnd: true, endRequestedAt: 9))
        XCTAssertEqual(reopened.driftEvents.count, SharedAppGroupStore.maxDriftEvents)
        XCTAssertEqual(reopened.driftEvents.last?.occurredAt, 59)

        // Without the container file, UserDefaults is the fallback.
        try? FileManager.default.removeItem(at: dir)
        XCTAssertEqual(SharedAppGroupStore(suiteName: suite, directory: nil).focusState, state)
    }

    func testHubConfigOrCreateIsStable() {
        let (store, _, _) = makeStore()
        let first = store.hubConfigOrCreate(deviceIdPrefix: "ipados")
        XCTAssertTrue(first.deviceId.hasPrefix("ipados-"))
        XCTAssertEqual(store.hubConfigOrCreate(deviceIdPrefix: "ipados"), first)
        store.focusState = nil
        XCTAssertNil(store.focusState)
    }
}
