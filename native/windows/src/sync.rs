//! Focus Sync Hub client.
//!
//! * `SyncClient` — blocking calls for `GET/PATCH /v1/state`, heartbeats, health.
//! * `SyncWorker` — background threads: SSE stream on `/v1/events` with
//!   auto-reconnect + fallback polling, and a periodic heartbeat. Holds the
//!   latest state, works offline (local patches are applied immediately and
//!   flushed to the hub when it comes back).

use crate::http::{self, SseParser};
use crate::protocol::{ClipboardItem, FileDrop, HubEvent, LinkHandoff};
use crate::state::{now_ms, FocusSyncState, ScreenContext};
use serde::Serialize;
use serde_json::{json, Value};
use std::io::BufRead;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};

pub const DEFAULT_HUB: &str = "http://100.97.174.73:47821";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(4);
const SSE_IDLE_TIMEOUT: Duration = Duration::from_secs(20);
const HEARTBEAT_EVERY: Duration = Duration::from_secs(10);
const POLL_EVERY: Duration = Duration::from_secs(3);
/// Per-read/write timeout for file uploads/downloads.
const TRANSFER_TIMEOUT: Duration = Duration::from_secs(60);
/// Hub's `POST /v1/files` limit.
pub const MAX_DROP_BYTES: u64 = 50 * 1024 * 1024;

#[derive(Debug)]
pub enum SyncError {
    Io(std::io::Error),
    Status(u16, String),
    Json(serde_json::Error),
}

impl std::fmt::Display for SyncError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            SyncError::Io(e) => write!(f, "network: {e}"),
            SyncError::Status(s, b) => write!(f, "hub returned HTTP {s}: {}", b.chars().take(200).collect::<String>()),
            SyncError::Json(e) => write!(f, "bad JSON from hub: {e}"),
        }
    }
}
impl std::error::Error for SyncError {}
impl From<std::io::Error> for SyncError {
    fn from(e: std::io::Error) -> Self {
        SyncError::Io(e)
    }
}
impl From<serde_json::Error> for SyncError {
    fn from(e: serde_json::Error) -> Self {
        SyncError::Json(e)
    }
}

/// Body of `POST /v1/devices/<id>/heartbeat`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Heartbeat {
    pub name: String,
    pub platform: &'static str,
    pub shield_active: bool,
    pub blocking_capability: String,
    pub screen_context: Option<ScreenContext>,
}

#[derive(Clone, Debug)]
pub struct SyncClient {
    pub hub: String,
    pub token: Option<String>,
}

impl SyncClient {
    pub fn new(hub: &str, token: Option<String>) -> Self {
        Self { hub: hub.trim_end_matches('/').to_string(), token: token.filter(|t| !t.is_empty()) }
    }

    /// `--hub` flag > `PLOVER_SYNC_HUB` > default tailnet address.
    pub fn from_env(hub_flag: Option<&str>) -> Self {
        let hub = hub_flag
            .map(str::to_string)
            .or_else(|| std::env::var("PLOVER_SYNC_HUB").ok().filter(|s| !s.is_empty()))
            .unwrap_or_else(|| DEFAULT_HUB.to_string());
        Self::new(&hub, std::env::var("PLOVER_SYNC_TOKEN").ok())
    }

    fn headers(&self, json_body: bool) -> Vec<(&'static str, String)> {
        let mut h = vec![("Accept", "application/json".to_string())];
        if json_body {
            h.push(("Content-Type", "application/json".to_string()));
        }
        if let Some(t) = &self.token {
            h.push(("Authorization", format!("Bearer {t}")));
        }
        h
    }

    fn call(&self, method: &str, path: &str, body: Option<&Value>) -> Result<Value, SyncError> {
        let bytes = body.map(serde_json::to_vec).transpose()?;
        let resp = http::request(
            method,
            &format!("{}{}", self.hub, path),
            &self.headers(body.is_some()),
            bytes.as_deref(),
            REQUEST_TIMEOUT,
        )?;
        if !(200..300).contains(&resp.status) {
            return Err(SyncError::Status(resp.status, resp.text()));
        }
        Ok(serde_json::from_slice(&resp.body)?)
    }

    pub fn health(&self) -> Result<Value, SyncError> {
        self.call("GET", "/v1/health", None)
    }

    pub fn get_state(&self) -> Result<FocusSyncState, SyncError> {
        Ok(serde_json::from_value(self.call("GET", "/v1/state", None)?)?)
    }

    pub fn patch_state(&self, patch: &Value) -> Result<FocusSyncState, SyncError> {
        Ok(serde_json::from_value(self.call("PATCH", "/v1/state", Some(patch))?)?)
    }

    /// Returns the hub's state snapshot from the heartbeat response.
    pub fn heartbeat(&self, device_id: &str, hb: &Heartbeat) -> Result<FocusSyncState, SyncError> {
        let body = serde_json::to_value(hb)?;
        let v = self.call("POST", &format!("/v1/devices/{}/heartbeat", encode_path(device_id)), Some(&body))?;
        Ok(serde_json::from_value(v.get("state").cloned().unwrap_or(Value::Null))?)
    }

    /// Streams `/v1/events` and calls `on_state` for every `state` event until
    /// the stream ends, errors or `stop` is set.
    pub fn stream_events(
        &self,
        stop: &AtomicBool,
        mut on_state: impl FnMut(FocusSyncState),
    ) -> Result<(), SyncError> {
        self.stream_hub_events(stop, |ev| {
            if let HubEvent::State(s) = ev {
                on_state(*s)
            }
        })
    }

    /// Streams `/v1/events` as typed events (state, clipboard, file, handoff).
    /// Unknown event names are skipped; malformed bodies are logged and skipped.
    pub fn stream_hub_events(
        &self,
        stop: &AtomicBool,
        mut on_event: impl FnMut(HubEvent),
    ) -> Result<(), SyncError> {
        let mut headers = self.headers(false);
        headers.push(("Accept", "text/event-stream".to_string()));
        let (status, mut body) =
            http::open_stream(&format!("{}/v1/events", self.hub), &headers, REQUEST_TIMEOUT, SSE_IDLE_TIMEOUT)?;
        if status != 200 {
            return Err(SyncError::Status(status, String::new()));
        }
        let mut parser = SseParser::default();
        let mut line = String::new();
        while !stop.load(Ordering::Relaxed) {
            line.clear();
            if body.read_line(&mut line)? == 0 {
                return Ok(()); // server closed
            }
            if let Some(ev) = parser.feed_line(&line) {
                match HubEvent::from_sse(&ev) {
                    Ok(Some(e)) => on_event(e),
                    Ok(None) => {}
                    Err(e) => eprintln!("[sync] ignoring malformed {} event: {e}", ev.event),
                }
            }
        }
        Ok(())
    }

    // ---- Plover Continuity ----

    /// Extracts `key` from `{ ok, <key>: {...} }`, or takes the whole body.
    fn unwrap_field<T: serde::de::DeserializeOwned>(v: Value, key: &str) -> Result<T, SyncError> {
        let inner = match v.get(key) {
            Some(x) => x.clone(),
            None => v,
        };
        Ok(serde_json::from_value(inner)?)
    }

    /// `POST /v1/clipboard` — share copied text/link with every device.
    pub fn push_clipboard(&self, text: &str, source_id: &str, source_name: &str) -> Result<ClipboardItem, SyncError> {
        let body = json!({ "text": text, "sourceDeviceId": source_id, "sourceDeviceName": source_name });
        Self::unwrap_field(self.call("POST", "/v1/clipboard", Some(&body))?, "clipboard")
    }

    /// `POST /v1/handoff` — the caller validates the URL first.
    pub fn push_handoff(
        &self,
        url: &str,
        title: Option<&str>,
        source_id: &str,
        source_name: &str,
        target: Option<&str>,
    ) -> Result<LinkHandoff, SyncError> {
        let body = json!({
            "url": url,
            "title": title,
            "sourceDeviceId": source_id,
            "sourceDeviceName": source_name,
            "targetDeviceId": target,
        });
        Self::unwrap_field(self.call("POST", "/v1/handoff", Some(&body))?, "handoff")
    }

    /// `POST /v1/files` with a raw body (max 50 MB).
    pub fn upload_bytes(
        &self,
        filename: &str,
        mime: &str,
        bytes: &[u8],
        source_id: &str,
        source_name: &str,
        target: Option<&str>,
    ) -> Result<FileDrop, SyncError> {
        if bytes.len() as u64 > MAX_DROP_BYTES {
            return Err(SyncError::Io(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                format!("{filename} is {} bytes; Plover Drop limit is 50 MB", bytes.len()),
            )));
        }
        let mut headers = self.headers(false);
        headers.push(("Content-Type", mime.to_string()));
        headers.push(("X-Plover-Filename", encode_path(filename)));
        headers.push(("X-Plover-Sender-Id", encode_path(source_id)));
        headers.push(("X-Plover-Sender-Name", encode_path(source_name)));
        if let Some(t) = target.filter(|t| !t.is_empty()) {
            headers.push(("X-Plover-Target-Id", encode_path(t)));
        }
        let url = format!("{}/v1/files", self.hub);
        // One retry on a dropped connection (flaky Wi-Fi / tailnet, loaded loopback).
        let resp = match http::request("POST", &url, &headers, Some(bytes), TRANSFER_TIMEOUT) {
            Err(e) if matches!(e.kind(), std::io::ErrorKind::ConnectionReset | std::io::ErrorKind::ConnectionAborted) => {
                thread::sleep(Duration::from_millis(250));
                http::request("POST", &url, &headers, Some(bytes), TRANSFER_TIMEOUT)?
            }
            r => r?,
        };
        if !(200..300).contains(&resp.status) {
            return Err(SyncError::Status(resp.status, resp.text()));
        }
        Self::unwrap_field(serde_json::from_slice(&resp.body)?, "drop")
    }

    /// Reads a local file and uploads it as a Plover Drop.
    pub fn upload_file(
        &self,
        path: &std::path::Path,
        source_id: &str,
        source_name: &str,
        target: Option<&str>,
    ) -> Result<FileDrop, SyncError> {
        let meta = std::fs::metadata(path)?;
        if !meta.is_file() {
            return Err(SyncError::Io(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                format!("{} is not a file", path.display()),
            )));
        }
        if meta.len() > MAX_DROP_BYTES {
            return Err(SyncError::Io(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                format!("{} is {} bytes; Plover Drop limit is 50 MB", path.display(), meta.len()),
            )));
        }
        let bytes = std::fs::read(path)?;
        let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "file".into());
        self.upload_bytes(&name, crate::drops::mime_for(&name), &bytes, source_id, source_name, target)
    }

    /// `GET /v1/files/:id` — raw bytes of a drop.
    pub fn download_file(&self, drop: &FileDrop) -> Result<Vec<u8>, SyncError> {
        // Only ever fetch from the hub's own /v1/files/ namespace.
        let path = match drop.download_path.as_deref() {
            Some(p) if p.starts_with("/v1/files/") && !p.contains("..") && !p.contains("://") => p.to_string(),
            _ => format!("/v1/files/{}", encode_path(&drop.id)),
        };
        let mut headers = self.headers(false);
        headers[0].1 = "*/*".into();
        let resp = http::request("GET", &format!("{}{}", self.hub, path), &headers, None, TRANSFER_TIMEOUT)?;
        if !(200..300).contains(&resp.status) {
            return Err(SyncError::Status(resp.status, resp.text()));
        }
        Ok(resp.body)
    }
}

fn encode_path(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Link {
    /// Never reached the hub yet.
    Connecting,
    /// SSE stream is open.
    Live,
    /// Stream down, but polling/heartbeats succeed.
    Polling,
    /// Hub unreachable; running on local state.
    Offline,
}

pub struct SyncShared {
    pub state: FocusSyncState,
    pub link: Link,
    pub last_error: Option<String>,
    /// Local changes made while offline, merged, flushed on reconnect.
    pub pending_patch: Option<Value>,
}

type ChangeFn = dyn Fn() + Send + Sync;
type HeartbeatFn = dyn Fn() -> Heartbeat + Send + Sync;
type EventFn = dyn Fn(&HubEvent) + Send + Sync;

pub struct SyncWorker {
    pub client: SyncClient,
    pub device_id: String,
    shared: Mutex<SyncShared>,
    stop: AtomicBool,
    hb_wake: (Mutex<bool>, Condvar),
    on_change: Box<ChangeFn>,
    heartbeat_fn: Mutex<Option<Box<HeartbeatFn>>>,
    event_fn: Mutex<Option<Arc<EventFn>>>,
}

impl SyncWorker {
    pub fn new(client: SyncClient, device_id: String, on_change: impl Fn() + Send + Sync + 'static) -> Arc<Self> {
        Arc::new(Self {
            client,
            device_id,
            shared: Mutex::new(SyncShared {
                state: FocusSyncState::initial(now_ms()),
                link: Link::Connecting,
                last_error: None,
                pending_patch: None,
            }),
            stop: AtomicBool::new(false),
            hb_wake: (Mutex::new(false), Condvar::new()),
            on_change: Box::new(on_change),
            heartbeat_fn: Mutex::new(None),
            event_fn: Mutex::new(None),
        })
    }

    pub fn set_heartbeat_source(&self, f: impl Fn() -> Heartbeat + Send + Sync + 'static) {
        *self.heartbeat_fn.lock().unwrap() = Some(Box::new(f));
    }

    /// Receives every hub event: continuity events from the SSE stream, and
    /// every state snapshot (SSE, fallback poll or heartbeat) so missed
    /// continuity items are caught up from `state.drops` / `state.handoffs`.
    /// Called on the sync threads.
    pub fn set_event_hook(&self, f: impl Fn(&HubEvent) + Send + Sync + 'static) {
        *self.event_fn.lock().unwrap() = Some(Arc::new(f));
    }

    fn emit(&self, ev: &HubEvent) {
        let f = self.event_fn.lock().unwrap().clone();
        if let Some(f) = f {
            f(ev);
        }
    }

    pub fn state(&self) -> FocusSyncState {
        self.shared.lock().unwrap().state.clone()
    }

    pub fn link(&self) -> Link {
        self.shared.lock().unwrap().link
    }

    pub fn snapshot(&self) -> (FocusSyncState, Link, Option<String>) {
        let s = self.shared.lock().unwrap();
        (s.state.clone(), s.link, s.last_error.clone())
    }

    fn set_link(&self, link: Link, err: Option<String>) {
        let changed = {
            let mut s = self.shared.lock().unwrap();
            let changed = s.link != link;
            s.link = link;
            if err.is_some() || link == Link::Live {
                s.last_error = err;
            }
            changed
        };
        if changed {
            (self.on_change)();
        }
    }

    fn accept_remote(&self, remote: FocusSyncState) {
        if self.event_fn.lock().unwrap().is_some() {
            self.emit(&HubEvent::State(Box::new(remote.clone())));
        }
        let changed = {
            let mut s = self.shared.lock().unwrap();
            if s.pending_patch.is_some() {
                // Our offline edits win until flushed; don't regress to hub state.
                false
            } else if s.state != remote {
                s.state = remote;
                true
            } else {
                false
            }
        };
        if changed {
            (self.on_change)();
        }
    }

    /// Apply a patch locally right away and send it to the hub in the background.
    pub fn patch(self: &Arc<Self>, patch: Value) {
        {
            let mut s = self.shared.lock().unwrap();
            s.state.apply_local_patch(&patch, now_ms());
            s.pending_patch = Some(merge_patch(s.pending_patch.take(), &patch));
        }
        (self.on_change)();
        let me = Arc::clone(self);
        thread::spawn(move || me.flush_pending());
    }

    /// Blocking variant used by the CLI: returns whether the hub accepted it.
    pub fn patch_blocking(self: &Arc<Self>, patch: Value) -> bool {
        {
            let mut s = self.shared.lock().unwrap();
            s.state.apply_local_patch(&patch, now_ms());
            s.pending_patch = Some(merge_patch(s.pending_patch.take(), &patch));
        }
        (self.on_change)();
        self.flush_pending()
    }

    fn flush_pending(&self) -> bool {
        let pending = self.shared.lock().unwrap().pending_patch.clone();
        let Some(p) = pending else { return true };
        match self.client.patch_state(&p) {
            Ok(remote) => {
                {
                    let mut s = self.shared.lock().unwrap();
                    // Only clear if nothing newer was queued meanwhile.
                    if s.pending_patch.as_ref() == Some(&p) {
                        s.pending_patch = None;
                        s.state = remote;
                    }
                }
                (self.on_change)();
                true
            }
            Err(e) => {
                self.set_link(Link::Offline, Some(e.to_string()));
                false
            }
        }
    }

    pub fn nudge_heartbeat(&self) {
        let (lock, cv) = &self.hb_wake;
        *lock.lock().unwrap() = true;
        cv.notify_one();
    }

    pub fn stop(&self) {
        self.stop.store(true, Ordering::Relaxed);
        self.nudge_heartbeat();
    }

    pub fn stopped(&self) -> bool {
        self.stop.load(Ordering::Relaxed)
    }

    /// Spawns the event-stream and heartbeat threads.
    pub fn start(self: &Arc<Self>) {
        let me = Arc::clone(self);
        thread::Builder::new()
            .name("plover-sse".into())
            .spawn(move || me.events_loop())
            .expect("spawn sse thread");
        let me = Arc::clone(self);
        thread::Builder::new()
            .name("plover-heartbeat".into())
            .spawn(move || me.heartbeat_loop())
            .expect("spawn heartbeat thread");
    }

    fn events_loop(self: Arc<Self>) {
        let mut backoff = Duration::from_millis(500);
        while !self.stopped() {
            if !self.flush_pending() {
                self.poll_wait(backoff);
                backoff = (backoff * 2).min(Duration::from_secs(10));
                continue;
            }
            let me = Arc::clone(&self);
            let mut got_first = false;
            let res = self.client.stream_hub_events(&self.stop, |ev| {
                if !got_first {
                    got_first = true;
                    me.set_link(Link::Live, None);
                }
                match ev {
                    HubEvent::State(st) => me.accept_remote(*st),
                    other => me.emit(&other),
                }
            });
            if self.stopped() {
                break;
            }
            if got_first {
                backoff = Duration::from_millis(500);
            }
            let err = match res {
                Ok(()) => "event stream closed".to_string(),
                Err(e) => e.to_string(),
            };
            // Fallback: poll the state directly while the stream is down.
            match self.client.get_state() {
                Ok(st) => {
                    self.set_link(Link::Polling, Some(err));
                    self.accept_remote(st);
                }
                Err(e) => self.set_link(Link::Offline, Some(e.to_string())),
            }
            self.poll_wait(backoff);
            backoff = (backoff * 2).min(Duration::from_secs(10));
        }
    }

    /// Sleep `d`, polling state every POLL_EVERY in the meantime.
    fn poll_wait(&self, d: Duration) {
        let until = Instant::now() + d;
        while !self.stopped() && Instant::now() < until {
            let step = POLL_EVERY.min(until.saturating_duration_since(Instant::now()));
            thread::sleep(step.max(Duration::from_millis(50)));
        }
    }

    fn heartbeat_loop(self: Arc<Self>) {
        while !self.stopped() {
            let hb = self.heartbeat_fn.lock().unwrap().as_ref().map(|f| f());
            if let Some(hb) = hb {
                match self.client.heartbeat(&self.device_id, &hb) {
                    Ok(st) => {
                        if self.link() == Link::Offline || self.link() == Link::Connecting {
                            self.set_link(Link::Polling, None);
                        }
                        // Heartbeat responses double as a poll when SSE is down.
                        if self.link() != Link::Live {
                            self.accept_remote(st);
                        }
                    }
                    Err(e) => {
                        if self.link() != Link::Live {
                            self.set_link(Link::Offline, Some(e.to_string()));
                        }
                    }
                }
            }
            let (lock, cv) = &self.hb_wake;
            let mut woke = lock.lock().unwrap();
            if !*woke {
                woke = cv.wait_timeout(woke, HEARTBEAT_EVERY).unwrap().0;
            }
            *woke = false;
        }
    }
}

fn merge_patch(prev: Option<Value>, next: &Value) -> Value {
    let mut base = prev.unwrap_or_else(|| json!({}));
    if let (Some(b), Some(n)) = (base.as_object_mut(), next.as_object()) {
        for (k, v) in n {
            b.insert(k.clone(), v.clone());
        }
    }
    base
}

/// Patch bodies shared by tray, shield, CLI.
pub mod patches {
    use super::*;

    pub fn start_focus(mode: &str, minutes: u64, task: Option<&str>, by: &str) -> Value {
        let now = now_ms();
        json!({
            "updatedBy": by,
            "focusActive": true,
            "blockingMode": mode,
            "startedAt": now,
            "endsAt": now + minutes * 60_000,
            "taskTitle": task.unwrap_or("Deep work session"),
        })
    }

    pub fn end_focus(by: &str) -> Value {
        json!({ "updatedBy": by, "focusActive": false, "startedAt": null, "endsAt": null })
    }

    pub fn set_mode(mode: &str, by: &str) -> Value {
        json!({ "updatedBy": by, "blockingMode": mode })
    }
}
