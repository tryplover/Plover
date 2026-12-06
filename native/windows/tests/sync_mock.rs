//! SyncWorker against an in-process mock hub (std TcpListener): SSE stream
//! with chunked encoding, stream drop -> fallback poll -> reconnect, offline
//! local patches flushed on reconnect, heartbeat body shape.

use plover_windows::state::FocusSyncState;
use plover_windows::sync::{patches, Heartbeat, Link, SyncClient, SyncWorker};
use serde_json::Value;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

#[derive(Default)]
struct Mock {
    state: Mutex<Option<FocusSyncState>>,
    sse_connects: AtomicU32,
    polls: AtomicU32,
    heartbeats: Mutex<Vec<(String, Value)>>,
    patches: Mutex<Vec<Value>>,
    /// While > 0, the SSE endpoint ends the stream after the first event.
    drop_streams: AtomicU32,
}

fn read_request(s: &mut TcpStream) -> Option<(String, String, Vec<u8>)> {
    let mut r = BufReader::new(s.try_clone().ok()?);
    let mut line = String::new();
    r.read_line(&mut line).ok()?;
    let mut parts = line.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.to_string();
    let mut len = 0usize;
    loop {
        let mut h = String::new();
        r.read_line(&mut h).ok()?;
        if h.trim().is_empty() {
            break;
        }
        if let Some((k, v)) = h.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                len = v.trim().parse().unwrap_or(0);
            }
        }
    }
    let mut body = vec![0u8; len];
    r.read_exact(&mut body).ok()?;
    Some((method, path, body))
}

fn respond(s: &mut TcpStream, status: u16, body: &str) {
    let _ = write!(s, "HTTP/1.1 {status} OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
}

fn chunk(s: &mut TcpStream, data: &str) -> std::io::Result<()> {
    write!(s, "{:x}\r\n{data}\r\n", data.len())?;
    s.flush()
}

fn serve(mock: Arc<Mock>) -> u16 {
    let l = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = l.local_addr().unwrap().port();
    std::thread::spawn(move || {
        for conn in l.incoming() {
            let Ok(mut s) = conn else { continue };
            let mock = mock.clone();
            std::thread::spawn(move || {
                let Some((method, path, body)) = read_request(&mut s) else { return };
                let cur = || serde_json::to_string(mock.state.lock().unwrap().as_ref().unwrap()).unwrap();
                match (method.as_str(), path.as_str()) {
                    ("GET", "/v1/state") => {
                        mock.polls.fetch_add(1, Ordering::SeqCst);
                        respond(&mut s, 200, &cur());
                    }
                    ("GET", "/v1/health") => respond(&mut s, 200, "{\"ok\":true}"),
                    ("PATCH", "/v1/state") => {
                        let p: Value = serde_json::from_slice(&body).unwrap();
                        {
                            let mut g = mock.state.lock().unwrap();
                            let st = g.as_mut().unwrap();
                            st.apply_local_patch(&p, plover_windows::state::now_ms());
                        }
                        mock.patches.lock().unwrap().push(p);
                        respond(&mut s, 200, &cur());
                    }
                    ("POST", p) if p.starts_with("/v1/devices/") => {
                        let id = p.trim_start_matches("/v1/devices/").trim_end_matches("/heartbeat").to_string();
                        mock.heartbeats.lock().unwrap().push((id, serde_json::from_slice(&body).unwrap()));
                        respond(&mut s, 200, &format!("{{\"ok\":true,\"device\":{{}},\"state\":{}}}", cur()));
                    }
                    ("GET", "/v1/events") => {
                        mock.sse_connects.fetch_add(1, Ordering::SeqCst);
                        let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n");
                        if chunk(&mut s, &format!("event: state\ndata: {}\n\n", cur())).is_err() {
                            return;
                        }
                        if mock.drop_streams.load(Ordering::SeqCst) > 0 {
                            mock.drop_streams.fetch_sub(1, Ordering::SeqCst);
                            let _ = s.write_all(b"0\r\n\r\n");
                            return;
                        }
                        // Keep streaming: keepalive comments + changed states.
                        let mut last = cur();
                        for _ in 0..400 {
                            std::thread::sleep(Duration::from_millis(50));
                            let now = cur();
                            let msg = if now != last { format!("event: state\ndata: {now}\n\n") } else { ": keepalive\n\n".into() };
                            last = now;
                            if chunk(&mut s, &msg).is_err() {
                                return;
                            }
                        }
                    }
                    _ => respond(&mut s, 404, "{}"),
                }
            });
        }
    });
    port
}

fn wait_for(what: &str, timeout: Duration, mut f: impl FnMut() -> bool) {
    let start = Instant::now();
    while start.elapsed() < timeout {
        if f() {
            return;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    panic!("timed out waiting for {what}");
}

#[test]
fn streams_state_reconnects_and_flushes_offline_patches() {
    let mock = Arc::new(Mock::default());
    *mock.state.lock().unwrap() = Some(FocusSyncState::initial(1));
    mock.drop_streams.store(1, Ordering::SeqCst); // first stream dies immediately
    let port = serve(mock.clone());

    let changes = Arc::new(AtomicU32::new(0));
    let c2 = changes.clone();
    let w = SyncWorker::new(SyncClient::new(&format!("http://127.0.0.1:{port}"), Some("tok".into())), "win-test".into(), move || {
        c2.fetch_add(1, Ordering::SeqCst);
    });
    w.set_heartbeat_source(|| Heartbeat {
        name: "Test (Windows)".into(),
        platform: "windows",
        shield_active: false,
        blocking_capability: "win32-shield".into(),
        screen_context: None,
    });
    w.start();

    // Stream dropped once -> fallback GET poll -> reconnect -> Live.
    wait_for("second SSE connect", Duration::from_secs(10), || mock.sse_connects.load(Ordering::SeqCst) >= 2);
    assert!(mock.polls.load(Ordering::SeqCst) >= 1, "polled while stream was down");
    wait_for("live link", Duration::from_secs(5), || w.link() == Link::Live);

    // Remote change arrives over SSE.
    mock.state.lock().unwrap().as_mut().unwrap().apply_local_patch(
        &serde_json::json!({"focusActive": true, "endsAt": plover_windows::state::now_ms() + 600_000, "taskTitle": "From Mac"}),
        plover_windows::state::now_ms(),
    );
    wait_for("focus via SSE", Duration::from_secs(5), || w.state().focus_active);
    assert_eq!(w.state().task_title.as_deref(), Some("From Mac"));
    assert!(changes.load(Ordering::SeqCst) > 0);

    // Local patch goes to the hub.
    assert!(w.patch_blocking(patches::end_focus("windows:test")));
    assert!(!mock.state.lock().unwrap().as_ref().unwrap().focus_active);
    assert_eq!(mock.patches.lock().unwrap().last().unwrap()["focusActive"], false);

    // Heartbeat shape.
    w.nudge_heartbeat();
    wait_for("heartbeat", Duration::from_secs(5), || !mock.heartbeats.lock().unwrap().is_empty());
    let (id, body) = mock.heartbeats.lock().unwrap()[0].clone();
    assert_eq!(id, "win-test");
    assert_eq!(body["platform"], "windows");
    assert_eq!(body["shieldActive"], false);
    assert_eq!(body["blockingCapability"], "win32-shield");
    w.stop();
}

#[test]
fn works_offline_and_syncs_when_hub_appears() {
    // Reserve a port, then close it so the hub is "down".
    let port = {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        l.local_addr().unwrap().port()
    };
    let w = SyncWorker::new(SyncClient::new(&format!("http://127.0.0.1:{port}"), None), "win-off".into(), || {});
    w.start();
    // Local toggle works with no hub.
    assert!(!w.patch_blocking(patches::start_focus("all", 25, Some("Offline task"), "windows:test")));
    let st = w.state();
    assert!(st.focus_active && st.effective_focus(plover_windows::state::now_ms()));
    assert_eq!(st.task_title.as_deref(), Some("Offline task"));
    wait_for("offline link", Duration::from_secs(5), || w.link() == Link::Offline);

    // Hub comes up on that port: the pending patch is flushed, not overwritten.
    let mock = Arc::new(Mock::default());
    *mock.state.lock().unwrap() = Some(FocusSyncState::initial(1));
    let mock2 = mock.clone();
    std::thread::spawn(move || {
        let l = TcpListener::bind(("127.0.0.1", port)).unwrap();
        for conn in l.incoming().flatten() {
            let m = mock2.clone();
            std::thread::spawn(move || handle_one(conn, m));
        }
    });
    wait_for("pending patch flushed", Duration::from_secs(15), || !mock.patches.lock().unwrap().is_empty());
    let sent = mock.patches.lock().unwrap()[0].clone();
    assert_eq!(sent["focusActive"], true);
    assert_eq!(sent["taskTitle"], "Offline task");
    wait_for("hub state adopted", Duration::from_secs(10), || {
        w.link() == Link::Live && w.state().focus_active && mock.state.lock().unwrap().as_ref().unwrap().focus_active
    });
    w.stop();
}

fn handle_one(mut s: TcpStream, mock: Arc<Mock>) {
    let Some((method, path, body)) = read_request(&mut s) else { return };
    let cur = || serde_json::to_string(mock.state.lock().unwrap().as_ref().unwrap()).unwrap();
    match (method.as_str(), path.as_str()) {
        ("GET", "/v1/state") => respond(&mut s, 200, &cur()),
        ("PATCH", "/v1/state") => {
            let p: Value = serde_json::from_slice(&body).unwrap();
            mock.state.lock().unwrap().as_mut().unwrap().apply_local_patch(&p, plover_windows::state::now_ms());
            mock.patches.lock().unwrap().push(p);
            respond(&mut s, 200, &cur());
        }
        ("POST", _) => respond(&mut s, 200, &format!("{{\"ok\":true,\"state\":{}}}", cur())),
        ("GET", "/v1/events") => {
            let _ = write!(s, "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nTransfer-Encoding: chunked\r\n\r\n");
            let mut last = String::new();
            for _ in 0..400 {
                let now = cur();
                let msg = if now != last { format!("event: state\ndata: {now}\n\n") } else { ": keepalive\n\n".into() };
                last = now;
                if chunk(&mut s, &msg).is_err() {
                    return;
                }
                std::thread::sleep(Duration::from_millis(50));
            }
        }
        _ => respond(&mut s, 404, "{}"),
    }
}
