//! Wire-format tests against shared/sync-protocol/focus-sync-state.schema.json.

use plover_windows::state::*;
use plover_windows::sync::Heartbeat;
use serde_json::{json, Value};
use std::path::PathBuf;

fn schema() -> Value {
    let p = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../shared/sync-protocol/focus-sync-state.schema.json");
    serde_json::from_str(&std::fs::read_to_string(&p).expect("schema file")).unwrap()
}

fn sample() -> Value {
    json!({
        "version": 1,
        "revision": 42,
        "updatedAt": 1_765_000_000_000u64,
        "updatedBy": "web-dashboard",
        "focusActive": true,
        "blockingMode": "all",
        "startedAt": 1_765_000_000_000u64,
        "endsAt": 1_765_001_500_000u64,
        "taskTitle": "Ship the Windows shield",
        "stepTitle": null,
        "blockedDomains": ["youtube.com", "reddit.com"],
        "allowlistedApps": ["code.exe", "com.apple.dt.Xcode"],
        "peeks": { "youtube.com": 1_765_000_300_000u64 },
        "devices": {
            "mac-1": {
                "deviceId": "mac-1", "name": "Jeff's Mac", "platform": "macos", "online": true,
                "lastSeen": 1_765_000_000_000u64, "shieldActive": false, "blockingCapability": "family-controls",
                "screenContext": {
                    "app": "Xcode", "title": "Plover.xcodeproj", "urlHost": null, "ocrSnippet": null,
                    "summary": null, "source": "ax-workspace", "confidence": 0.9, "capturedAt": 1_765_000_000_000u64
                }
            },
            "windows-dell": {
                "deviceId": "windows-dell", "name": "DELL (Windows)", "platform": "windows", "online": false,
                "lastSeen": 1, "shieldActive": true, "blockingCapability": null, "screenContext": null
            }
        },
        "someFutureField": {"ignored": true}
    })
}

#[test]
fn deserializes_full_state_from_schema_example() {
    let s: FocusSyncState = serde_json::from_value(sample()).unwrap();
    assert_eq!(s.version, 1);
    assert_eq!(s.revision, 42);
    assert!(s.focus_active);
    assert_eq!(s.blocking_mode, BlockingMode::All);
    assert_eq!(s.task_title.as_deref(), Some("Ship the Windows shield"));
    assert_eq!(s.step_title, None);
    assert_eq!(s.peeks["youtube.com"], 1_765_000_300_000);
    let mac = &s.devices["mac-1"];
    assert_eq!(mac.platform, Platform::Macos);
    assert_eq!(mac.screen_context.as_ref().unwrap().source.as_deref(), Some("ax-workspace"));
    let win = &s.devices["windows-dell"];
    assert_eq!(win.platform, Platform::Windows);
    assert!(win.shield_active && win.screen_context.is_none());
}

#[test]
fn serialized_state_has_every_schema_required_key() {
    let sc = schema();
    let s: FocusSyncState = serde_json::from_value(sample()).unwrap();
    let out = serde_json::to_value(&s).unwrap();
    for key in sc["required"].as_array().unwrap() {
        assert!(out.get(key.as_str().unwrap()).is_some(), "missing required key {key}");
    }
    let dev_required = sc["properties"]["devices"]["additionalProperties"]["required"].as_array().unwrap();
    for key in dev_required {
        assert!(out["devices"]["mac-1"].get(key.as_str().unwrap()).is_some(), "device missing {key}");
    }
    // Enum values this client emits are allowed by the schema.
    let platforms = &sc["properties"]["devices"]["additionalProperties"]["properties"]["platform"]["enum"];
    assert!(platforms.as_array().unwrap().contains(&json!("windows")));
    let sources = &sc["properties"]["devices"]["additionalProperties"]["properties"]["screenContext"]["properties"]["source"]["enum"];
    assert!(sources.as_array().unwrap().contains(&json!(plover_windows::context::SOURCE)));
    let modes = &sc["properties"]["blockingMode"]["enum"];
    assert_eq!(modes, &json!(["all", "blocklist"]));
}

#[test]
fn round_trips_and_ignores_unknown_fields() {
    let s: FocusSyncState = serde_json::from_value(sample()).unwrap();
    let again: FocusSyncState = serde_json::from_value(serde_json::to_value(&s).unwrap()).unwrap();
    assert_eq!(s, again);
}

#[test]
fn initial_state_matches_hub_defaults() {
    let s = FocusSyncState::initial(5);
    assert_eq!(s.blocking_mode, BlockingMode::All);
    assert!(!s.focus_active);
    for d in ["youtube.com", "reddit.com", "x.com", "instagram.com", "tiktok.com", "facebook.com"] {
        assert!(s.blocked_domains.iter().any(|x| x == d));
    }
    assert!(s.allowlisted_apps.iter().any(|a| a == "plover-windows.exe"));
}

#[test]
fn heartbeat_body_is_camel_case_windows() {
    let hb = Heartbeat {
        name: "DELL (Windows)".into(),
        platform: "windows",
        shield_active: true,
        blocking_capability: "win32-shield+hosts".into(),
        screen_context: Some(ScreenContext {
            app: Some("chrome.exe".into()),
            url_host: Some("youtube.com".into()),
            source: Some("win32-uia".into()),
            captured_at: 7,
            ..Default::default()
        }),
    };
    let v = serde_json::to_value(&hb).unwrap();
    assert_eq!(v["platform"], "windows");
    assert_eq!(v["shieldActive"], true);
    assert_eq!(v["blockingCapability"], "win32-shield+hosts");
    assert_eq!(v["screenContext"]["urlHost"], "youtube.com");
    assert_eq!(v["screenContext"]["source"], "win32-uia");
    assert_eq!(v["screenContext"]["capturedAt"], 7);
}

#[test]
fn normalize_domain_matches_hub() {
    assert_eq!(normalize_domain("yt").as_deref(), Some("youtube.com"));
    assert_eq!(normalize_domain("https://www.Reddit.com/r/swift?a=1").as_deref(), Some("reddit.com"));
    assert_eq!(normalize_domain("twitter").as_deref(), Some("twitter.com"));
    assert_eq!(normalize_domain("news.ycombinator.com:443").as_deref(), Some("news.ycombinator.com"));
    assert_eq!(normalize_domain("   "), None);
    assert_eq!(normalize_domain("bad domain.com"), None);
    assert_eq!(normalize_domain("0.0.0.0"), None);
}

#[test]
fn local_patch_follows_hub_semantics() {
    let mut s = FocusSyncState::initial(1000);
    s.apply_local_patch(
        &json!({"focusActive": true, "blockingMode": "blocklist", "startedAt": 1000, "endsAt": 61000,
                "taskTitle": "Write tests", "blockedDomains": ["yt", "https://www.reddit.com/x", "yt"],
                "peeks": {"youtube.com": 5000, "reddit.com": 10}, "updatedBy": "cli"}),
        1000,
    );
    assert!(s.focus_active);
    assert_eq!(s.blocking_mode, BlockingMode::Blocklist);
    assert_eq!(s.blocked_domains, vec!["youtube.com", "reddit.com"]);
    assert_eq!(s.peeks.len(), 1, "expired peek dropped");
    assert_eq!(s.revision, 1);
    assert!(s.effective_focus(60_999));
    assert!(!s.effective_focus(61_000), "expires at endsAt even offline");
    assert_eq!(s.remaining_ms(31_000), Some(30_000));
    s.apply_local_patch(&json!({"focusActive": false}), 2000);
    assert!(!s.focus_active && s.ends_at.is_none() && s.peeks.is_empty());
}

#[test]
fn countdown_format() {
    assert_eq!(format_mmss(0), "0:00");
    assert_eq!(format_mmss(25 * 60_000), "25:00");
    assert_eq!(format_mmss(61_999), "1:01");
    assert_eq!(format_mmss(3_726_000), "1:02:06");
}

#[test]
fn sse_parser_handles_events_comments_and_multiline() {
    use plover_windows::http::SseParser;
    let mut p = SseParser::default();
    assert!(p.feed_line(": keepalive").is_none());
    assert!(p.feed_line("").is_none());
    assert!(p.feed_line("event: state").is_none());
    assert!(p.feed_line("data: {\"a\":").is_none());
    assert!(p.feed_line("data: 1}\r").is_none());
    let ev = p.feed_line("").unwrap();
    assert_eq!(ev.event, "state");
    assert_eq!(ev.data, "{\"a\":\n1}");
}

#[test]
fn chunked_reader_decodes() {
    use plover_windows::http::ChunkedReader;
    use std::io::Read;
    let raw = b"5\r\nhello\r\n7;ext=1\r\n, world\r\n0\r\n\r\n";
    let mut out = String::new();
    ChunkedReader::new(&raw[..]).read_to_string(&mut out).unwrap();
    assert_eq!(out, "hello, world");
}

#[test]
fn ui_renders_offscreen_to_png() {
    let dir = std::env::temp_dir().join(format!("plover-preview-{}", std::process::id()));
    let files = plover_windows::preview::render_all(&dir).expect("render");
    assert_eq!(files.len(), 6);
    for f in &files {
        let bytes = std::fs::read(f).unwrap();
        assert!(bytes.starts_with(b"\x89PNG"), "{f} is a PNG");
        assert!(bytes.len() > 2_000, "{f} has content");
    }
    let _ = std::fs::remove_dir_all(&dir);
}
