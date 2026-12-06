//! Plover Continuity end to end against an in-process mock Sync Hub that
//! implements the continuity protocol (`/v1/clipboard`, `/v1/handoff`,
//! `/v1/files`, typed SSE events). Covers the real `plover-windows` binary
//! (`--send-file`, `--send-clip`, `--handoff`) and the daemon's engine
//! (SyncWorker SSE -> Continuity -> sink / drops folder).

use plover_windows::continuity::{Continuity, ContinuityConfig, ContinuitySink};
use plover_windows::hash::sha256_hex;
use plover_windows::protocol::{ClipKind, ClipboardItem, FileDrop, LinkHandoff};
use plover_windows::state::{now_ms, FocusSyncState};
use plover_windows::sync::{SyncClient, SyncWorker};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const ME: &str = "windows-test";

type Headers = HashMap<String, String>;
/// (method, path, headers, body)
type Request = (String, String, Headers, Vec<u8>);

#[derive(Default)]
struct Hub {
    state: Mutex<Option<FocusSyncState>>,
    /// SSE frames in order; each stream sends the ones appended after it opened.
    frames: Mutex<Vec<String>>,
    files: Mutex<HashMap<String, Vec<u8>>>,
    /// (method, path, headers, body) of every continuity POST.
    posts: Mutex<Vec<(String, Headers, Vec<u8>)>>,
    seq: AtomicU32,
}

impl Hub {
    fn next_id(&self, p: &str) -> String {
        format!("{p}-{}", self.seq.fetch_add(1, Ordering::SeqCst))
    }
    fn broadcast(&self, event: &str, data: &impl serde::Serialize) {
        self.frames.lock().unwrap().push(format!("event: {event}\ndata: {}\n\n", serde_json::to_string(data).unwrap()));
    }
    fn state_json(&self) -> String {
        serde_json::to_string(self.state.lock().unwrap().as_ref().unwrap()).unwrap()
    }
    fn posts_to(&self, path: &str) -> Vec<(HashMap<String, String>, Vec<u8>)> {
        self.posts.lock().unwrap().iter().filter(|p| p.0 == path).map(|p| (p.1.clone(), p.2.clone())).collect()
    }
}

fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 3 <= b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn read_request(s: &TcpStream) -> Option<Request> {
    let mut r = BufReader::new(s.try_clone().ok()?);
    let mut line = String::new();
    r.read_line(&mut line).ok()?;
    let mut parts = line.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.to_string();
    let mut headers = HashMap::new();
    loop {
        let mut h = String::new();
        r.read_line(&mut h).ok()?;
        if h.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = h.split_once(':') {
            headers.insert(k.trim().to_ascii_lowercase(), v.trim().to_string());
        }
    }
    let len: usize = headers.get("content-length").and_then(|v| v.parse().ok()).unwrap_or(0);
    let mut body = vec![0u8; len];
    r.read_exact(&mut body).ok()?;
    Some((method, path, headers, body))
}

fn respond(s: &mut TcpStream, status: u16, ctype: &str, body: &[u8]) {
    let _ = write!(s, "HTTP/1.1 {status} X\r\nContent-Type: {ctype}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", body.len());
    let _ = s.write_all(body);
}

fn json_ok(s: &mut TcpStream, v: Value) {
    respond(s, 200, "application/json", v.to_string().as_bytes());
}

fn handle(hub: &Hub, mut s: TcpStream) {
    let Some((method, path, headers, body)) = read_request(&s) else {
        return;
    };
    if method == "POST" && path.starts_with("/v1/") && !path.starts_with("/v1/devices/") {
        hub.posts.lock().unwrap().push((path.clone(), headers.clone(), body.clone()));
    }
    let now = now_ms();
    match (method.as_str(), path.as_str()) {
        ("GET", "/v1/state") => respond(&mut s, 200, "application/json", hub.state_json().as_bytes()),
        ("GET", "/v1/health") => json_ok(&mut s, json!({"ok": true})),
        ("POST", p) if p.starts_with("/v1/devices/") => {
            let st: Value = serde_json::from_str(&hub.state_json()).unwrap();
            json_ok(&mut s, json!({"ok": true, "state": st}));
        }
        ("POST", "/v1/clipboard") => {
            let b: Value = serde_json::from_slice(&body).unwrap();
            let text = b["text"].as_str().unwrap_or("").to_string();
            let is_url = text.starts_with("http://") || text.starts_with("https://");
            let clip = ClipboardItem {
                id: hub.next_id("clip"),
                kind: if is_url { ClipKind::Url } else { ClipKind::Text },
                url: is_url.then(|| text.clone()),
                hash: Some(sha256_hex(text.as_bytes())),
                text,
                source_device_id: b["sourceDeviceId"].as_str().unwrap_or("").into(),
                source_device_name: b["sourceDeviceName"].as_str().map(String::from),
                created_at: now,
            };
            {
                let mut g = hub.state.lock().unwrap();
                let st = g.as_mut().unwrap();
                st.clipboard = Some(clip.clone());
                st.recent_clips.insert(0, clip.clone());
            }
            hub.broadcast("clipboard", &clip);
            json_ok(&mut s, json!({"ok": true, "clipboard": clip}));
        }
        ("POST", "/v1/handoff") => {
            let b: Value = serde_json::from_slice(&body).unwrap();
            let h = LinkHandoff {
                id: hub.next_id("handoff"),
                url: b["url"].as_str().unwrap_or("").into(),
                title: b["title"].as_str().map(String::from),
                source_device_id: b["sourceDeviceId"].as_str().unwrap_or("").into(),
                source_device_name: b["sourceDeviceName"].as_str().map(String::from),
                target_device_id: b["targetDeviceId"].as_str().map(String::from),
                created_at: now,
            };
            hub.state.lock().unwrap().as_mut().unwrap().handoffs.insert(0, h.clone());
            hub.broadcast("handoff", &h);
            json_ok(&mut s, json!({"ok": true, "handoff": h}));
        }
        ("POST", "/v1/files") => {
            let id = hub.next_id("drop");
            let d = FileDrop {
                id: id.clone(),
                filename: pct_decode(headers.get("x-plover-filename").map(String::as_str).unwrap_or("file")),
                mime_type: headers.get("content-type").cloned(),
                size_bytes: body.len() as u64,
                sha256: Some(sha256_hex(&body)),
                source_device_id: pct_decode(headers.get("x-plover-sender-id").map(String::as_str).unwrap_or("")),
                source_device_name: headers.get("x-plover-sender-name").map(|v| pct_decode(v)),
                target_device_id: headers.get("x-plover-target-id").map(|v| pct_decode(v)),
                download_path: Some(format!("/v1/files/{id}")),
                created_at: now,
            };
            hub.files.lock().unwrap().insert(id, body);
            hub.state.lock().unwrap().as_mut().unwrap().drops.insert(0, d.clone());
            hub.broadcast("file", &d);
            json_ok(&mut s, json!({"ok": true, "drop": d}));
        }
        ("GET", p) if p.starts_with("/v1/files/") => {
            let id = &p["/v1/files/".len()..];
            match hub.files.lock().unwrap().get(id) {
                Some(bytes) => respond(&mut s, 200, "application/octet-stream", bytes),
                None => json_ok(&mut s, json!({"error": "not found"})),
            }
        }
        ("GET", "/v1/events") => {
            let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nConnection: close\r\n\r\n");
            let mut idx = hub.frames.lock().unwrap().len();
            if write!(s, "event: state\ndata: {}\n\n", hub.state_json()).is_err() {
                return;
            }
            for _ in 0..600 {
                std::thread::sleep(Duration::from_millis(25));
                let pending: Vec<String> = hub.frames.lock().unwrap()[idx..].to_vec();
                idx += pending.len();
                let out = if pending.is_empty() { ": keepalive\n\n".to_string() } else { pending.concat() };
                if s.write_all(out.as_bytes()).and_then(|_| s.flush()).is_err() {
                    return;
                }
            }
        }
        _ => respond(&mut s, 404, "application/json", b"{}"),
    }
}

fn serve() -> (Arc<Hub>, String) {
    let hub = Arc::new(Hub::default());
    *hub.state.lock().unwrap() = Some(FocusSyncState::initial(now_ms()));
    let l = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://127.0.0.1:{}", l.local_addr().unwrap().port());
    let h = hub.clone();
    std::thread::spawn(move || {
        for conn in l.incoming() {
            let Ok(s) = conn else { continue };
            let h = h.clone();
            std::thread::spawn(move || handle(&h, s));
        }
    });
    (hub, url)
}

fn wait_until(what: &str, timeout: Duration, mut f: impl FnMut() -> bool) {
    let t = Instant::now();
    while t.elapsed() < timeout {
        if f() {
            return;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    panic!("timed out waiting for {what}");
}

fn tmp_dir(name: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("plover-e2e-{}-{name}", std::process::id()));
    let _ = std::fs::remove_dir_all(&d);
    d
}

fn bin() -> Command {
    let mut c = Command::new(env!("CARGO_BIN_EXE_plover-windows"));
    c.env_remove("PLOVER_SYNC_TOKEN");
    c
}

// --------------------------------------------------------------- CLI ----

#[test]
fn cli_send_file_uploads_byte_exact() {
    let (hub, url) = serve();
    let dir = tmp_dir("cli-send");
    std::fs::create_dir_all(&dir).unwrap();
    let file = dir.join("CS341 Lecture 4.pdf");
    let bytes: Vec<u8> = (0..200_000u32).map(|i| (i.wrapping_mul(2654435761) >> 13) as u8).collect();
    std::fs::write(&file, &bytes).unwrap();

    let out = bin().args(["--hub", &url, "--device-id", ME, "--send-file"]).arg(&file).output().unwrap();
    assert!(out.status.success(), "stderr: {}", String::from_utf8_lossy(&out.stderr));
    let printed: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(printed["drop"]["filename"], "CS341 Lecture 4.pdf");
    assert_eq!(printed["drop"]["sha256"], sha256_hex(&bytes));

    let posts = hub.posts_to("/v1/files");
    assert_eq!(posts.len(), 1);
    let (headers, body) = &posts[0];
    assert_eq!(sha256_hex(body), sha256_hex(&bytes), "byte-exact upload");
    assert_eq!(body.len(), bytes.len());
    assert_eq!(headers["content-type"], "application/pdf");
    assert_eq!(headers["x-plover-filename"], "CS341%20Lecture%204.pdf");
    assert_eq!(headers["x-plover-sender-id"], ME);
    assert!(!headers.contains_key("x-plover-target-id"));

    // Missing file -> non-zero exit, nothing uploaded.
    let out = bin().args(["--hub", &url, "--device-id", ME, "--send-file"]).arg(dir.join("nope.pdf")).output().unwrap();
    assert!(!out.status.success());
    assert_eq!(hub.posts_to("/v1/files").len(), 1);
    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn cli_send_clip_and_handoff_with_validation() {
    let (hub, url) = serve();
    let out = bin().args(["--hub", &url, "--device-id", ME, "--send-clip", "midterm is in MC 2065"]).output().unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    let clips = hub.posts_to("/v1/clipboard");
    let b: Value = serde_json::from_slice(&clips[0].1).unwrap();
    assert_eq!(b["text"], "midterm is in MC 2065");
    assert_eq!(b["sourceDeviceId"], ME);

    let out = bin()
        .args(["--hub", &url, "--device-id", ME, "--handoff", "https://learn.uwaterloo.ca/d2l", "--title", "LEARN", "--target", "mac-1"])
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    let h: Value = serde_json::from_slice(&hub.posts_to("/v1/handoff")[0].1).unwrap();
    assert_eq!(h["url"], "https://learn.uwaterloo.ca/d2l");
    assert_eq!(h["title"], "LEARN");
    assert_eq!(h["targetDeviceId"], "mac-1");

    for bad in ["file:///C:/Windows/System32/cmd.exe", "cmd.exe", "javascript:alert(1)"] {
        let out = bin().args(["--hub", &url, "--device-id", ME, "--handoff", bad]).output().unwrap();
        assert!(!out.status.success(), "{bad} must be refused");
    }
    assert_eq!(hub.posts_to("/v1/handoff").len(), 1, "invalid links never reach the hub");
}

// ------------------------------------------------------------ engine ----

#[derive(Default)]
struct Sink {
    clips: Mutex<Vec<String>>,
    notes: Mutex<Vec<(String, String)>>,
    urls: Mutex<Vec<String>>,
}

impl ContinuitySink for Sink {
    fn write_clipboard(&self, text: &str) {
        self.clips.lock().unwrap().push(text.to_string());
    }
    fn notify(&self, title: &str, body: &str) {
        self.notes.lock().unwrap().push((title.to_string(), body.to_string()));
    }
    fn open_url(&self, url: &str) {
        self.urls.lock().unwrap().push(url.to_string());
    }
}

struct Rig {
    hub: Arc<Hub>,
    mac: SyncClient,
    sink: Arc<Sink>,
    cont: Arc<Continuity>,
    worker: Arc<SyncWorker>,
    dir: PathBuf,
}

fn rig(name: &str, auto_open: bool) -> Rig {
    let (hub, url) = serve();
    let dir = tmp_dir(name);
    let sink = Arc::new(Sink::default());
    let client = SyncClient::new(&url, None);
    let cont = Continuity::new(
        client.clone(),
        ContinuityConfig {
            device_id: ME.into(),
            device_name: "DESK (Windows)".into(),
            drops_dir: dir.clone(),
            clipboard_sync: true,
            auto_open_handoff: auto_open,
        },
        sink.clone(),
    );
    let worker = SyncWorker::new(client, ME.into(), || {});
    let c = cont.clone();
    worker.set_event_hook(move |ev| c.handle(ev));
    worker.start();
    wait_until("SSE live", Duration::from_secs(5), || worker.link() == plover_windows::sync::Link::Live);
    Rig { hub, mac: SyncClient::new(&url, None), sink, cont, worker, dir }
}

impl Drop for Rig {
    fn drop(&mut self) {
        self.worker.stop();
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

#[test]
fn incoming_files_auto_download_once_byte_exact() {
    let r = rig("recv", false);
    let bytes: Vec<u8> = (0..1_500_000u32).map(|i| (i ^ (i >> 7)) as u8).collect();
    let d = r.mac.upload_bytes("Problem Set 3.pdf", "application/pdf", &bytes, "mac-1", "Jeff's MacBook", None).unwrap();
    let dest = r.dir.join("Problem Set 3.pdf");
    wait_until("drop saved", Duration::from_secs(10), || dest.exists() && r.cont.idle());
    assert_eq!(sha256_hex(&std::fs::read(&dest).unwrap()), sha256_hex(&bytes), "byte-exact");
    assert_eq!(d.sha256.as_deref(), Some(sha256_hex(&bytes).as_str()));
    wait_until("notification", Duration::from_secs(2), || !r.sink.notes.lock().unwrap().is_empty());
    let (title, body) = r.sink.notes.lock().unwrap()[0].clone();
    assert_eq!(title, "Plover Drop: Problem Set 3.pdf");
    assert_eq!(body, "Problem Set 3.pdf from Jeff's MacBook");

    // Hostile name lands inside the drops dir; targeted-elsewhere and own drops are ignored.
    r.mac.upload_bytes("../../../evil.bat", "text/plain", b"echo pwned", "mac-1", "Mac", None).unwrap();
    r.mac.upload_bytes("for-ipad.txt", "text/plain", b"x", "mac-1", "Mac", Some("ipad-1")).unwrap();
    r.mac.upload_bytes("mine.txt", "text/plain", b"x", ME, "DESK", None).unwrap();
    r.mac.upload_bytes("for-me.txt", "text/plain", b"hello", "iphone-1", "iPhone", Some(ME)).unwrap();
    wait_until("evil.bat + for-me.txt", Duration::from_secs(10), || {
        r.dir.join("evil.bat").exists() && r.dir.join("for-me.txt").exists() && r.cont.idle()
    });
    std::thread::sleep(Duration::from_millis(400)); // let any stray event land
    assert!(!r.dir.join("for-ipad.txt").exists());
    assert!(!r.dir.join("mine.txt").exists());
    let parent = r.dir.parent().unwrap();
    assert!(!parent.join("evil.bat").exists() && !parent.parent().unwrap().join("evil.bat").exists());

    // The SSE event + the state snapshot (and a reconnect) never duplicate a file.
    let before: Vec<_> = std::fs::read_dir(&r.dir).unwrap().map(|e| e.unwrap().file_name()).collect();
    let snapshot = r.mac.get_state().unwrap();
    assert_eq!(snapshot.drops.len(), 5);
    r.cont.handle(&plover_windows::protocol::HubEvent::State(Box::new(snapshot)));
    std::thread::sleep(Duration::from_millis(300));
    let after: Vec<_> = std::fs::read_dir(&r.dir).unwrap().map(|e| e.unwrap().file_name()).collect();
    assert_eq!(before.len(), after.len(), "{after:?}");
    assert!(!after.iter().any(|n| n.to_string_lossy().contains("(1)")));
}

#[test]
fn clipboard_round_trip_without_loops() {
    let r = rig("clip", false);
    // Mac copies -> Windows clipboard gets it.
    r.mac.push_clipboard("https://cs.uwaterloo.ca/~cs341", "mac-1", "Jeff's MacBook").unwrap();
    wait_until("remote clip applied", Duration::from_secs(5), || r.sink.clips.lock().unwrap().len() == 1);
    assert_eq!(r.sink.clips.lock().unwrap()[0], "https://cs.uwaterloo.ca/~cs341");
    // WM_CLIPBOARDUPDATE for our own write -> no push back.
    r.cont.on_local_clipboard("https://cs.uwaterloo.ca/~cs341");
    std::thread::sleep(Duration::from_millis(300));
    assert_eq!(r.hub.posts_to("/v1/clipboard").len(), 1, "only the Mac's push");
    assert_eq!(r.cont.last_remote_clip().unwrap().source_device_id, "mac-1");

    // User copies on Windows -> pushed with our id.
    r.cont.on_local_clipboard("A1 due Friday 23:59");
    wait_until("local push", Duration::from_secs(5), || r.hub.posts_to("/v1/clipboard").len() == 2);
    let b: Value = serde_json::from_slice(&r.hub.posts_to("/v1/clipboard")[1].1).unwrap();
    assert_eq!(b["text"], "A1 due Friday 23:59");
    assert_eq!(b["sourceDeviceId"], ME);
    // Hub echoes it back over SSE: not re-written locally, not re-pushed.
    std::thread::sleep(Duration::from_millis(400));
    assert_eq!(r.sink.clips.lock().unwrap().len(), 1);
    assert_eq!(r.hub.posts_to("/v1/clipboard").len(), 2);

    // Toggle off: nothing flows either way.
    r.cont.set_clipboard_sync(false);
    r.cont.on_local_clipboard("private");
    r.mac.push_clipboard("while off", "mac-1", "Mac").unwrap();
    std::thread::sleep(Duration::from_millis(400));
    assert_eq!(r.sink.clips.lock().unwrap().len(), 1);
    assert_eq!(r.hub.posts_to("/v1/clipboard").len(), 3, "just the Mac's");
    // ...but "Copy Last Remote Clip" still works, and doesn't push.
    r.cont.set_clipboard_sync(true);
    assert!(r.cont.copy_last_remote_clip());
    assert_eq!(r.sink.clips.lock().unwrap().last().unwrap(), "while off");
    r.cont.on_local_clipboard("while off");
    std::thread::sleep(Duration::from_millis(200));
    assert_eq!(r.hub.posts_to("/v1/clipboard").len(), 3);
}

#[test]
fn handoff_opens_only_validated_web_links() {
    let r = rig("handoff", true);
    r.mac.push_handoff("https://www.youtube.com/watch?v=lecture", Some("CS341 lecture"), "ipad-1", "iPad", None).unwrap();
    r.mac.push_handoff("file:///C:/Windows/System32/cmd.exe", None, "ipad-1", "iPad", None).unwrap();
    r.mac.push_handoff("cmd.exe", None, "ipad-1", "iPad", Some(ME)).unwrap();
    r.mac.push_handoff("https://elsewhere.com", None, "ipad-1", "iPad", Some("mac-1")).unwrap();
    r.mac.push_handoff("https://own.com", None, ME, "DESK", None).unwrap();
    r.mac.push_handoff("http://piazza.com/x", None, "iphone-1", "iPhone", Some(ME)).unwrap();
    wait_until("two opens", Duration::from_secs(5), || r.sink.urls.lock().unwrap().len() == 2);
    std::thread::sleep(Duration::from_millis(300));
    assert_eq!(
        *r.sink.urls.lock().unwrap(),
        vec!["https://www.youtube.com/watch?v=lecture".to_string(), "http://piazza.com/x".to_string()]
    );
    let notes = r.sink.notes.lock().unwrap().clone();
    assert!(notes.contains(&("Handoff from iPad".into(), "CS341 lecture".into())), "{notes:?}");
    assert_eq!(notes.iter().filter(|n| n.0 == "Plover Handoff blocked").count(), 2);
    // Tray "Open Last Handoff Link" reopens the newest valid one.
    assert_eq!(r.cont.last_handoff().unwrap().url, "http://piazza.com/x");
    assert!(r.cont.open_last_handoff());
    assert_eq!(r.sink.urls.lock().unwrap().len(), 3);
}

#[test]
fn handoff_not_auto_opened_by_default_and_old_items_not_replayed() {
    let (hub, url) = serve();
    // Items that existed before the daemon started.
    let mac = SyncClient::new(&url, None);
    mac.push_handoff("https://old.example.com", None, "mac-1", "Mac", None).unwrap();
    mac.push_clipboard("old clip", "mac-1", "Mac").unwrap();
    {
        let mut g = hub.state.lock().unwrap();
        let st = g.as_mut().unwrap();
        st.handoffs[0].created_at -= 60_000;
        st.clipboard.as_mut().unwrap().created_at -= 60_000;
    }
    let sink = Arc::new(Sink::default());
    let client = SyncClient::new(&url, None);
    let dir = tmp_dir("noauto");
    let cont = Continuity::new(
        client.clone(),
        ContinuityConfig {
            device_id: ME.into(),
            device_name: "DESK".into(),
            drops_dir: dir.clone(),
            clipboard_sync: true,
            auto_open_handoff: false,
        },
        sink.clone(),
    );
    let worker = SyncWorker::new(client, ME.into(), || {});
    let c = cont.clone();
    worker.set_event_hook(move |ev| c.handle(ev));
    worker.start();
    wait_until("live", Duration::from_secs(5), || worker.link() == plover_windows::sync::Link::Live);
    std::thread::sleep(Duration::from_millis(300));
    assert!(sink.clips.lock().unwrap().is_empty(), "stale clip not pasted over the user's clipboard");
    assert!(sink.urls.lock().unwrap().is_empty() && sink.notes.lock().unwrap().is_empty());
    // ...but they're available from the tray.
    assert_eq!(cont.last_remote_clip().unwrap().text, "old clip");
    assert_eq!(cont.last_handoff().unwrap().url, "https://old.example.com");

    mac.push_handoff("https://new.example.com", None, "mac-1", "Mac", None).unwrap();
    wait_until("notified", Duration::from_secs(5), || !sink.notes.lock().unwrap().is_empty());
    assert!(sink.urls.lock().unwrap().is_empty(), "no --auto-open-handoff -> notify only");
    worker.stop();
    let _ = std::fs::remove_dir_all(&dir);
}
