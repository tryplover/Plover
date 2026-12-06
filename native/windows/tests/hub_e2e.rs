//! Live tests against the real hub: `node services/sync-hub/server.mjs`.
//! Skipped (with a message) when `node` isn't on PATH.
//!
//! 1. `SyncClient` <-> hub: auth, GET/PATCH, heartbeat, SSE broadcast.
//! 2. The built `plover-windows.exe` daemon (headless and GUI): connects,
//!    heartbeats as platform "windows", arms blocking on `focusActive: true`
//!    (hosts block written to a TEMP hosts file), clears it on
//!    `focusActive: false`, and cleans up on exit while focus is still on.

use plover_windows::state::FocusSyncState;
use plover_windows::sync::{Heartbeat, SyncClient};
use serde_json::{json, Value};
use std::io::{BufRead, BufReader};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::AtomicBool;
use std::time::{Duration, Instant};

const TOKEN: &str = "e2e-secret";

struct Hub {
    child: Child,
    url: String,
    dir: PathBuf,
}

impl Drop for Hub {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

fn node_available() -> bool {
    Command::new("node").arg("--version").stdout(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
}

fn start_hub(tag: &str) -> Option<Hub> {
    if !node_available() {
        eprintln!("SKIP: node not on PATH");
        return None;
    }
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let server = root.join("../../services/sync-hub/server.mjs").canonicalize().unwrap();
    let dir = std::env::temp_dir().join(format!("plover-e2e-{}-{tag}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    let mut child = Command::new("node")
        .arg(root.join("tests/support/start-hub.mjs"))
        .arg(&server)
        .arg("0")
        .arg(dir.join("state.json"))
        .env("PLOVER_SYNC_TOKEN", TOKEN)
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .spawn()
        .expect("spawn node hub");
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap()).read_line(&mut line).unwrap();
    let port: u16 = line.trim().strip_prefix("READY ").expect("hub READY line").parse().unwrap();
    Some(Hub { child, url: format!("http://127.0.0.1:{port}"), dir })
}

fn wait_for<T>(what: &str, timeout: Duration, mut f: impl FnMut() -> Option<T>) -> T {
    let start = Instant::now();
    loop {
        if let Some(v) = f() {
            return v;
        }
        if start.elapsed() > timeout {
            panic!("timed out after {timeout:?} waiting for {what}");
        }
        std::thread::sleep(Duration::from_millis(100));
    }
}

#[test]
fn sync_client_against_real_hub() {
    let Some(hub) = start_hub("client") else { return };
    let bad = SyncClient::new(&hub.url, None);
    match bad.get_state() {
        Err(plover_windows::sync::SyncError::Status(401, _)) => {}
        other => panic!("expected 401 without token, got {other:?}"),
    }
    let c = SyncClient::new(&hub.url, Some(TOKEN.into()));
    let s0 = c.get_state().unwrap();
    assert_eq!(s0.version, 1);
    assert!(!s0.focus_active);

    // SSE: initial snapshot, then the broadcast caused by our PATCH.
    let stop = std::sync::Arc::new(AtomicBool::new(false));
    let (tx, rx) = std::sync::mpsc::channel::<FocusSyncState>();
    let c2 = c.clone();
    let stop2 = stop.clone();
    std::thread::spawn(move || {
        let _ = c2.stream_events(&stop2, |s| {
            let _ = tx.send(s);
        });
    });
    let first = rx.recv_timeout(Duration::from_secs(5)).expect("initial SSE state");
    assert_eq!(first.revision, s0.revision);

    let now = plover_windows::state::now_ms();
    let patched = c
        .patch_state(&json!({"updatedBy": "windows:e2e", "focusActive": true, "blockingMode": "blocklist",
                             "startedAt": now, "endsAt": now + 600_000, "taskTitle": "E2E",
                             "peeks": {"yt": now + 30_000}}))
        .unwrap();
    assert!(patched.focus_active);
    assert_eq!(patched.peeks.keys().collect::<Vec<_>>(), vec!["youtube.com"], "hub normalised the peek");
    let pushed = rx.recv_timeout(Duration::from_secs(5)).expect("SSE broadcast after PATCH");
    assert!(pushed.focus_active && pushed.task_title.as_deref() == Some("E2E"));

    let st = c
        .heartbeat(
            "windows-e2e",
            &Heartbeat {
                name: "E2E (Windows)".into(),
                platform: "windows",
                shield_active: true,
                blocking_capability: "win32-shield+hosts".into(),
                screen_context: Some(plover_windows::state::ScreenContext {
                    app: Some("chrome.exe".into()),
                    url_host: Some("youtube.com".into()),
                    source: Some("win32-uia".into()),
                    confidence: Some(0.95),
                    captured_at: now,
                    ..Default::default()
                }),
            },
        )
        .unwrap();
    let d = &st.devices["windows-e2e"];
    assert_eq!(d.platform, plover_windows::state::Platform::Windows);
    assert!(d.online && d.shield_active);
    assert_eq!(d.screen_context.as_ref().unwrap().source.as_deref(), Some("win32-uia"));
    stop.store(true, std::sync::atomic::Ordering::Relaxed);
}

fn read_status(p: &PathBuf) -> Option<Value> {
    serde_json::from_str(&std::fs::read_to_string(p).ok()?).ok()
}

fn run_daemon_e2e(gui: bool) {
    let tag = if gui { "gui" } else { "headless" };
    let Some(hub) = start_hub(tag) else { return };
    let c = SyncClient::new(&hub.url, Some(TOKEN.into()));
    let hosts = hub.dir.join("hosts");
    let original = "# test hosts\r\n127.0.0.1 localhost\r\n";
    std::fs::write(&hosts, original).unwrap();
    let status = hub.dir.join("status.json");
    let device = format!("windows-e2e-{tag}");
    let system_hosts_before = std::fs::read(plover_windows::hosts::system_hosts_path()).ok();

    let mut cmd = Command::new(env!("CARGO_BIN_EXE_plover-windows"));
    cmd.args(["--hub", &hub.url, "--device-id", &device, "--run-for", "20"])
        .arg("--hosts-file")
        .arg(&hosts)
        .arg("--status-file")
        .arg(&status)
        .env("PLOVER_SYNC_TOKEN", TOKEN)
        .env("PLOVER_SUSPEND_JOURNAL", hub.dir.join("suspended.json"))
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit());
    if !gui {
        cmd.arg("--headless");
    }
    let mut daemon = cmd.spawn().expect("spawn plover-windows");
    let out = daemon.stdout.take().unwrap();
    let log = std::sync::Arc::new(std::sync::Mutex::new(Vec::<String>::new()));
    let log2 = log.clone();
    std::thread::spawn(move || {
        for line in BufReader::new(out).lines().map_while(Result::ok) {
            println!("[daemon:{}] {line}", if gui { "gui" } else { "headless" });
            log2.lock().unwrap().push(line);
        }
    });

    // 1. Connects + heartbeats as a Windows device.
    let dev = wait_for("device heartbeat on hub", Duration::from_secs(10), || {
        c.get_state().ok()?.devices.get(&device).cloned()
    });
    assert_eq!(dev.platform, plover_windows::state::Platform::Windows);
    assert!(dev.online);
    assert!(dev.blocking_capability.as_deref().unwrap_or("").starts_with("win32-shield+hosts"));
    wait_for("live SSE link", Duration::from_secs(10), || {
        (read_status(&status)?["link"] == "Live").then_some(())
    });

    // 2. Another device starts focus -> this one arms blocking.
    let now = plover_windows::state::now_ms();
    c.patch_state(&json!({"updatedBy": "mac:e2e", "focusActive": true, "blockingMode": "all",
                          "startedAt": now, "endsAt": now + 600_000, "taskTitle": "E2E deep work"}))
        .unwrap();
    let st = wait_for("daemon armed", Duration::from_secs(5), || {
        let s = read_status(&status)?;
        (s["focusActive"] == true).then_some(s)
    });
    assert_eq!(st["blockingMode"], "all");
    let text = std::fs::read_to_string(&hosts).unwrap();
    assert!(text.starts_with(original));
    for d in ["youtube.com", "reddit.com", "x.com", "instagram.com", "tiktok.com", "facebook.com"] {
        assert!(text.contains(&format!("0.0.0.0 {d}\r\n0.0.0.0 www.{d}\r\n")), "{d} in temp hosts");
    }

    // 3. Focus ends from the hub -> block removed, file restored exactly.
    c.patch_state(&json!({"updatedBy": "mac:e2e", "focusActive": false})).unwrap();
    wait_for("daemon disarmed", Duration::from_secs(5), || {
        (read_status(&status)?["focusActive"] == false).then_some(())
    });
    wait_for("hosts restored", Duration::from_secs(3), || {
        (std::fs::read_to_string(&hosts).ok()? == original).then_some(())
    });

    // 4. Re-arm, then let --run-for expire while focus is ON: exit must clean up.
    let now = plover_windows::state::now_ms();
    c.patch_state(&json!({"focusActive": true, "endsAt": now + 600_000})).unwrap();
    wait_for("re-armed", Duration::from_secs(5), || {
        std::fs::read_to_string(&hosts).ok()?.contains("0.0.0.0 youtube.com").then_some(())
    });
    let code = wait_for("daemon exit", Duration::from_secs(30), || daemon.try_wait().ok()?);
    assert!(code.success(), "clean exit: {code:?}");
    assert_eq!(std::fs::read_to_string(&hosts).unwrap(), original, "exit removed the block");
    let fin = read_status(&status).unwrap();
    assert_eq!(fin["running"], false);
    assert_eq!(fin["shieldActive"], false);
    assert_eq!(
        std::fs::read(plover_windows::hosts::system_hosts_path()).ok(),
        system_hosts_before,
        "system hosts never touched"
    );
    let lines = log.lock().unwrap().join("\n");
    assert!(lines.contains("daemon up"), "{lines}");
    assert!(lines.contains("focus=true"), "{lines}");
}

#[test]
fn daemon_headless_end_to_end() {
    run_daemon_e2e(false);
}

#[test]
fn daemon_gui_end_to_end() {
    run_daemon_e2e(true);
}
