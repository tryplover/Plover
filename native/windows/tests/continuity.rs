//! Plover Continuity unit tests: SHA-256, clipboard loop suppression,
//! filename sanitisation, handoff URL validation, wire compatibility.

use plover_windows::clipboard::{clip_hash, ClipSync, MAX_CLIP_BYTES};
use plover_windows::drops::{sanitize_filename, unique_path, DropError, DropReceiver};
use plover_windows::handoff::{validate_url, UrlError};
use plover_windows::hash::{sha256_hex, Sha256};
use plover_windows::http::SseParser;
use plover_windows::protocol::{is_incoming, ClipKind, ClipboardItem, FileDrop, HubEvent};
use plover_windows::state::FocusSyncState;

const ME: &str = "windows-desk";

fn clip(id: &str, from: &str, text: &str, at: u64) -> ClipboardItem {
    ClipboardItem {
        id: id.into(),
        kind: ClipKind::Text,
        text: text.into(),
        source_device_id: from.into(),
        source_device_name: Some("Jeff's MacBook".into()),
        created_at: at,
        ..Default::default()
    }
}

// ---------------------------------------------------------------- hash ----

#[test]
fn sha256_known_vectors() {
    assert_eq!(sha256_hex(b""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    assert_eq!(sha256_hex(b"abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert_eq!(
        sha256_hex(b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
    // Streaming in odd-sized pieces == one shot (1 MB of 'a').
    let data = vec![b'a'; 1_000_000];
    let mut h = Sha256::new();
    for piece in data.chunks(997) {
        h.update(piece);
    }
    let streamed: String = h.finish().iter().map(|b| format!("{b:02x}")).collect();
    assert_eq!(streamed, "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");
    assert_eq!(sha256_hex(&data), streamed);
}

// ----------------------------------------------------------- clipboard ----

#[test]
fn incoming_clip_is_written_once_and_never_bounces_back() {
    let mut s = ClipSync::new(ME);
    let c = clip("c1", "mac-1", "https://piazza.com/class/cs341", 100);
    assert_eq!(s.on_remote(&c).as_deref(), Some("https://piazza.com/class/cs341"));
    assert_eq!(s.last_synced_hash(), Some(clip_hash("https://piazza.com/class/cs341").as_str()));
    // Writing it fires WM_CLIPBOARDUPDATE: the local read must NOT be pushed.
    assert_eq!(s.on_local("https://piazza.com/class/cs341"), None);
    // ...even if the clipboard rewrote line endings.
    let mut s2 = ClipSync::new(ME);
    s2.on_remote(&clip("m", "ipad-1", "line one\nline two", 1));
    assert_eq!(s2.on_local("line one\r\nline two"), None);
    // The same clip again (SSE event + state snapshot) is not re-applied.
    assert_eq!(s.on_remote(&c), None);
    assert_eq!(s.last_remote().map(|c| c.id.as_str()), Some("c1"));
}

#[test]
fn local_change_is_pushed_and_its_echo_is_ignored() {
    let mut s = ClipSync::new(ME);
    assert_eq!(s.on_local("Lecture 4 notes").as_deref(), Some("Lecture 4 notes"));
    // Unchanged clipboard (poll fallback / repeated update) -> no second push.
    assert_eq!(s.on_local("Lecture 4 notes"), None);
    // The hub broadcasts our own clip back: never applied.
    assert_eq!(s.on_remote(&clip("c2", ME, "Lecture 4 notes", 200)), None);
    assert!(s.last_remote().is_none(), "own clips aren't 'remote'");
    // A new copy pushes again; copying the old text again after a remote clip pushes too.
    assert!(s.on_local("something else").is_some());
    assert!(s.on_remote(&clip("c3", "mac-1", "from mac", 300)).is_some());
    assert_eq!(s.on_local("Lecture 4 notes").as_deref(), Some("Lecture 4 notes"));
}

#[test]
fn empty_oversized_stale_and_unknown_clips_are_skipped() {
    let mut s = ClipSync::new(ME);
    assert_eq!(s.on_local(""), None);
    assert_eq!(s.on_local("   \r\n\t "), None);
    let big = "x".repeat(MAX_CLIP_BYTES + 1);
    assert_eq!(s.on_local(&big), None);
    assert_eq!(s.on_remote(&clip("big", "mac-1", &big, 1)), None);
    assert_eq!(s.on_remote(&clip("e", "mac-1", "  ", 1)), None);
    let mut img = clip("img", "mac-1", "x", 5);
    img.kind = ClipKind::Unknown;
    assert_eq!(s.on_remote(&img), None);
    // Newer applied first; an older one arriving late is ignored.
    assert!(s.on_remote(&clip("new", "mac-1", "new", 50)).is_some());
    assert_eq!(s.on_remote(&clip("old", "mac-1", "old", 40)), None);
    // URL-only clip pastes the URL.
    let mut u = clip("u", "iphone", "", 60);
    u.kind = ClipKind::Url;
    u.url = Some("https://learn.uwaterloo.ca".into());
    assert_eq!(s.on_remote(&u).as_deref(), Some("https://learn.uwaterloo.ca"));
}

// --------------------------------------------------------------- drops ----

#[test]
fn filename_sanitisation_blocks_traversal_and_keeps_normal_names() {
    assert_eq!(sanitize_filename("CS341 Lecture 4.pdf"), "CS341 Lecture 4.pdf");
    assert_eq!(sanitize_filename("résumé (final) v2.docx"), "résumé (final) v2.docx");
    assert_eq!(sanitize_filename("IMG_2041.HEIC"), "IMG_2041.HEIC");
    assert_eq!(sanitize_filename("../../evil.exe"), "evil.exe");
    assert_eq!(sanitize_filename(r"..\..\Windows\System32\drivers\etc\hosts"), "hosts");
    assert_eq!(sanitize_filename(r"C:\Users\Public\x.txt"), "x.txt");
    assert_eq!(sanitize_filename("/etc/passwd"), "passwd");
    assert_eq!(sanitize_filename("C:evil.txt"), "C_evil.txt");
    assert_eq!(sanitize_filename("notes.txt:hidden-stream"), "notes.txt_hidden-stream");
    assert_eq!(sanitize_filename("a<b>c|d?e*f\"g.txt"), "a_b_c_d_e_f_g.txt");
    assert_eq!(sanitize_filename("tab\there\u{0}.txt"), "tab_here_.txt");
    for bad in ["..", ".", "", "../", "..\\", "   ", "...", "/"] {
        let s = sanitize_filename(bad);
        assert_eq!(s, "Plover Drop file", "{bad:?}");
    }
    assert_eq!(sanitize_filename("CON"), "_CON");
    assert_eq!(sanitize_filename("nul.txt"), "_nul.txt");
    assert_eq!(sanitize_filename("COM1.log"), "_COM1.log");
    assert_eq!(sanitize_filename("console.txt"), "console.txt");
    assert_eq!(sanitize_filename("trailing dot. "), "trailing dot");
    let long = format!("{}.pdf", "a".repeat(500));
    let s = sanitize_filename(&long);
    assert!(s.chars().count() <= 160 && s.ends_with(".pdf"), "{s}");
    for s in ["../../x", "a/b", r"a\b", "c:d", "..", "x/../../y"] {
        let out = sanitize_filename(s);
        assert!(!out.contains(['/', '\\', ':']) && out != ".." && out != ".", "{s:?} -> {out:?}");
    }
}

fn tmp_dir(name: &str) -> std::path::PathBuf {
    let d = std::env::temp_dir().join(format!("plover-cont-{}-{name}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    d
}

#[test]
fn drop_receiver_verifies_hash_dedups_and_never_overwrites() {
    let dir = tmp_dir("recv");
    let r = DropReceiver::new(dir.clone());
    let bytes = b"%PDF-1.7 lecture slides".to_vec();
    let mut d = FileDrop {
        id: "d1".into(),
        filename: "../CS341 Lecture 4.pdf".into(),
        size_bytes: bytes.len() as u64,
        sha256: Some(sha256_hex(&bytes)),
        source_device_id: "mac-1".into(),
        ..Default::default()
    };
    assert!(r.claim("d1"));
    assert!(!r.claim("d1"), "second claim refused");
    let p = r.save(&d, &bytes).unwrap();
    assert_eq!(p, dir.join("CS341 Lecture 4.pdf"));
    assert_eq!(std::fs::read(&p).unwrap(), bytes);
    // Ledger survives a restart.
    assert!(DropReceiver::new(dir.clone()).already_received("d1"));
    // Same name again -> "(1)", the original is untouched.
    d.id = "d2".into();
    let p2 = r.save(&d, &bytes).unwrap();
    assert_eq!(p2, dir.join("CS341 Lecture 4 (1).pdf"));
    assert_eq!(unique_path(&dir, "CS341 Lecture 4.pdf"), dir.join("CS341 Lecture 4 (2).pdf"));
    // Corrupted bytes are rejected and nothing is written.
    d.id = "d3".into();
    d.filename = "tampered.pdf".into();
    match r.save(&d, b"not the same bytes") {
        Err(DropError::HashMismatch { .. }) => {}
        other => panic!("expected mismatch, got {other:?}"),
    }
    assert!(!dir.join("tampered.pdf").exists());
    assert!(!std::fs::read_dir(&dir).unwrap().any(|e| e.unwrap().file_name().to_string_lossy().ends_with(".partial")));
    let _ = std::fs::remove_dir_all(&dir);
}

// ------------------------------------------------------------- handoff ----

#[test]
fn handoff_urls_only_http_and_https() {
    assert_eq!(validate_url("https://learn.uwaterloo.ca/d2l/home").unwrap(), "https://learn.uwaterloo.ca/d2l/home");
    assert_eq!(validate_url("  HTTPS://Example.com/a?b=c#d ").unwrap(), "https://Example.com/a?b=c#d");
    assert!(validate_url("http://100.97.174.73:47821/v1/state").is_ok());
    assert!(validate_url("http://[::1]:8080/").is_ok());
    assert!(validate_url("https://user@site.com/x").is_ok());
    for (bad, why) in [
        ("file:///C:/Windows/System32/cmd.exe", UrlError::Scheme),
        ("cmd.exe", UrlError::Scheme),
        (r"C:\Windows\System32\cmd.exe", UrlError::BadCharacters),
        (r"\\evil-share\payload.exe", UrlError::BadCharacters),
        ("javascript:alert(1)", UrlError::Scheme),
        ("ms-settings:privacy", UrlError::Scheme),
        ("search-ms:query=x", UrlError::Scheme),
        ("ftp://files.example.com/x", UrlError::Scheme),
        ("httpsx://evil.com", UrlError::Scheme),
        ("https://", UrlError::MissingHost),
        ("https:///path", UrlError::MissingHost),
        ("https://evil.com/ & calc.exe", UrlError::BadCharacters),
        ("https://evil.com/\"x", UrlError::BadCharacters),
        ("https://exa mple.com", UrlError::BadCharacters),
        ("https://evil.com\n/x", UrlError::BadCharacters),
        ("https://host:port/x", UrlError::BadHost),
        ("", UrlError::Empty),
    ] {
        assert_eq!(validate_url(bad), Err(why), "{bad:?}");
    }
    assert_eq!(validate_url(&format!("https://a.com/{}", "x".repeat(5000))), Err(UrlError::TooLong));
}

// ------------------------------------------------------------ protocol ----

const OLD_HUB_STATE: &str = r#"{"version":1,"revision":3,"updatedAt":1,"updatedBy":"x","focusActive":false,
 "blockingMode":"all","blockedDomains":[],"allowlistedApps":[],"peeks":{},"devices":{}}"#;

#[test]
fn state_without_continuity_fields_still_parses_and_round_trips() {
    let s: FocusSyncState = serde_json::from_str(OLD_HUB_STATE).unwrap();
    assert!(s.clipboard.is_none() && s.drops.is_empty() && s.handoffs.is_empty() && s.recent_clips.is_empty());
    let out = serde_json::to_value(&s).unwrap();
    assert!(out.get("drops").is_none(), "empty continuity fields aren't sent to old hubs");
}

#[test]
fn state_with_continuity_fields_parses() {
    let mut v: serde_json::Value = serde_json::from_str(OLD_HUB_STATE).unwrap();
    v["clipboard"] = serde_json::json!({"id":"c1","kind":"url","text":"https://x.com","url":"https://x.com",
        "hash":"abc","sourceDeviceId":"mac-1","sourceDeviceName":"Mac","createdAt":5});
    v["recentClips"] = serde_json::json!([{"id":"c0","kind":"image","text":"","sourceDeviceId":"mac-1","createdAt":1}]);
    v["drops"] = serde_json::json!([{"id":"d1","filename":"a.pdf","mimeType":"application/pdf","sizeBytes":3,
        "sha256":"00","sourceDeviceId":"ipad","sourceDeviceName":"iPad","targetDeviceId":null,
        "downloadPath":"/v1/files/d1","createdAt":9,"somethingNew":true}]);
    v["handoffs"] = serde_json::json!([{"id":"h1","url":"https://a.com","sourceDeviceId":"iphone","createdAt":2}]);
    let s: FocusSyncState = serde_json::from_value(v).unwrap();
    assert_eq!(s.clipboard.as_ref().unwrap().kind, ClipKind::Url);
    assert_eq!(s.recent_clips[0].kind, ClipKind::Unknown, "future kinds parse as Unknown");
    assert_eq!(s.drops[0].download_path.as_deref(), Some("/v1/files/d1"));
    assert!(s.drops[0].is_for(ME));
    assert_eq!(s.handoffs[0].sender(), "iphone");
}

#[test]
fn incoming_targeting_rules() {
    assert!(is_incoming("mac-1", None, ME));
    assert!(is_incoming("mac-1", Some(""), ME));
    assert!(is_incoming("mac-1", Some(ME), ME));
    assert!(!is_incoming("mac-1", Some("ipad-1"), ME), "targeted elsewhere");
    assert!(!is_incoming(ME, None, ME), "our own");
}

#[test]
fn sse_parser_emits_typed_events() {
    let mut p = SseParser::default();
    let mut out = Vec::new();
    let stream = format!(
        "event: state\ndata: {}\n\n: keepalive\n\nevent: clipboard\ndata: {{\"id\":\"c\",\"kind\":\"text\",\"text\":\"hi\",\"sourceDeviceId\":\"mac\",\"createdAt\":1}}\n\n\
         event: file\ndata: {{\"id\":\"d\",\"filename\":\"a.txt\",\"sizeBytes\":1,\"sourceDeviceId\":\"mac\",\"createdAt\":1}}\n\n\
         event: handoff\ndata: {{\"id\":\"h\",\"url\":\"https://a.com\",\"sourceDeviceId\":\"mac\",\"createdAt\":1}}\n\n\
         event: presence\ndata: {{}}\n\n",
        OLD_HUB_STATE.replace('\n', "")
    );
    for line in stream.split_inclusive('\n') {
        if let Some(ev) = p.feed_line(line) {
            out.push(HubEvent::from_sse(&ev).unwrap());
        }
    }
    let names: Vec<_> = out.iter().map(|e| e.as_ref().map(|e| e.name())).collect();
    assert_eq!(names, vec![Some("state"), Some("clipboard"), Some("file"), Some("handoff"), None]);
    match &out[1] {
        Some(HubEvent::Clipboard(c)) => assert_eq!(c.text, "hi"),
        other => panic!("{other:?}"),
    }
}
