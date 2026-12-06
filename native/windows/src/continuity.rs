//! Plover Continuity engine: Universal Clipboard, Plover Drop and Link
//! Handoff, driven by hub events.
//!
//! Runs on the sync threads; anything that must touch the desktop (the
//! clipboard, tray balloons, the browser) goes through a [`ContinuitySink`],
//! which the GUI implements by posting to the UI thread and tests implement
//! with plain vectors.

use crate::clipboard::ClipSync;
use crate::drops::{DropError, DropReceiver};
use crate::handoff::validate_url;
use crate::protocol::{ClipboardItem, FileDrop, HubEvent, LinkHandoff};
use crate::state::{now_ms, FocusSyncState};
use crate::sync::{SyncClient, SyncError};
use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;

/// Drops older than this found in a state snapshot are not auto-downloaded.
const DROP_CATCH_UP_MS: u64 = 24 * 60 * 60 * 1000;
/// Tolerance for hub/client clock skew when deciding what's "new".
const CLOCK_SLACK_MS: u64 = 5_000;

/// Desktop side effects.
pub trait ContinuitySink: Send + Sync {
    /// Put `text` on the local clipboard (already loop-suppressed).
    fn write_clipboard(&self, text: &str);
    /// Tray balloon (`NIF_INFO`) or log line.
    fn notify(&self, title: &str, body: &str);
    /// Open an already-validated http(s) URL.
    fn open_url(&self, url: &str);
}

#[derive(Debug, Clone)]
pub struct ContinuityConfig {
    pub device_id: String,
    pub device_name: String,
    pub drops_dir: PathBuf,
    pub clipboard_sync: bool,
    pub auto_open_handoff: bool,
}

pub struct Continuity {
    client: SyncClient,
    device_id: String,
    device_name: String,
    clipboard_on: AtomicBool,
    auto_open_handoff: bool,
    clip: Mutex<ClipSync>,
    drops: DropReceiver,
    handoffs_seen: Mutex<VecDeque<String>>,
    last_handoff: Mutex<Option<LinkHandoff>>,
    started_at: u64,
    sink: Arc<dyn ContinuitySink>,
    in_flight: AtomicUsize,
}

fn log(msg: &str) {
    println!("[plover {}] continuity: {msg}", now_ms());
}

impl Continuity {
    pub fn new(client: SyncClient, cfg: ContinuityConfig, sink: Arc<dyn ContinuitySink>) -> Arc<Self> {
        Arc::new(Self {
            client,
            clip: Mutex::new(ClipSync::new(&cfg.device_id)),
            drops: DropReceiver::new(cfg.drops_dir),
            device_id: cfg.device_id,
            device_name: cfg.device_name,
            clipboard_on: AtomicBool::new(cfg.clipboard_sync),
            auto_open_handoff: cfg.auto_open_handoff,
            handoffs_seen: Mutex::new(VecDeque::new()),
            last_handoff: Mutex::new(None),
            started_at: now_ms().saturating_sub(CLOCK_SLACK_MS),
            sink,
            in_flight: AtomicUsize::new(0),
        })
    }

    pub fn drops_dir(&self) -> &std::path::Path {
        &self.drops.dir
    }

    pub fn clipboard_sync(&self) -> bool {
        self.clipboard_on.load(Ordering::Relaxed)
    }

    pub fn set_clipboard_sync(&self, on: bool) {
        self.clipboard_on.store(on, Ordering::Relaxed);
        log(&format!("universal clipboard {}", if on { "on" } else { "off" }));
    }

    pub fn last_remote_clip(&self) -> Option<ClipboardItem> {
        self.clip.lock().unwrap().last_remote().cloned()
    }

    pub fn last_handoff(&self) -> Option<LinkHandoff> {
        self.last_handoff.lock().unwrap().clone()
    }

    /// No downloads / uploads / pushes running.
    pub fn idle(&self) -> bool {
        self.in_flight.load(Ordering::SeqCst) == 0
    }

    fn spawn(self: &Arc<Self>, name: &str, f: impl FnOnce(&Arc<Self>) + Send + 'static) {
        self.in_flight.fetch_add(1, Ordering::SeqCst);
        let me = Arc::clone(self);
        let res = thread::Builder::new().name(format!("plover-{name}")).spawn(move || {
            f(&me);
            me.in_flight.fetch_sub(1, Ordering::SeqCst);
        });
        if res.is_err() {
            self.in_flight.fetch_sub(1, Ordering::SeqCst);
        }
    }

    /// Entry point for every hub event.
    pub fn handle(self: &Arc<Self>, ev: &HubEvent) {
        match ev {
            HubEvent::State(st) => self.catch_up(st),
            HubEvent::Clipboard(c) => self.remote_clip(c),
            HubEvent::File(d) => self.incoming_drop(d, true),
            HubEvent::Handoff(h) => self.incoming_handoff(h, true),
        }
    }

    /// Picks up continuity items carried in a state snapshot (missed events,
    /// offline gaps, polling mode). Old items are remembered, not replayed.
    fn catch_up(self: &Arc<Self>, st: &FocusSyncState) {
        {
            let mut clip = self.clip.lock().unwrap();
            for c in st.recent_clips.iter().chain(st.clipboard.iter()) {
                clip.note_remote(c);
            }
        }
        if let Some(c) = &st.clipboard {
            if c.created_at >= self.started_at {
                self.remote_clip(c);
            }
        }
        let now = now_ms();
        for d in &st.drops {
            if d.created_at.saturating_add(DROP_CATCH_UP_MS) >= now {
                self.incoming_drop(d, false);
            }
        }
        for h in &st.handoffs {
            self.incoming_handoff(h, h.created_at >= self.started_at);
        }
    }

    // ---- Universal Clipboard ----

    fn remote_clip(&self, c: &ClipboardItem) {
        let mut clip = self.clip.lock().unwrap();
        if !self.clipboard_sync() {
            clip.note_remote(c);
            return;
        }
        if let Some(text) = clip.on_remote(c) {
            drop(clip);
            log(&format!("clip from {} ({} chars) -> Windows clipboard", c.sender(), text.chars().count()));
            self.sink.write_clipboard(&text);
        }
    }

    /// The Windows clipboard changed to `text`; push it unless it's an echo.
    pub fn on_local_clipboard(self: &Arc<Self>, text: &str) {
        if !self.clipboard_sync() {
            return;
        }
        let Some(text) = self.clip.lock().unwrap().on_local(text) else { return };
        self.spawn("clip-push", move |me| match me.push_clip_now(&text) {
            Ok(c) => log(&format!("pushed local copy ({} chars) as {}", text.chars().count(), c.id)),
            Err(e) => log(&format!("clipboard push failed: {e}")),
        });
    }

    /// Blocking push (CLI `--send-clip`). Marks the text synced first.
    pub fn push_clip_now(&self, text: &str) -> Result<ClipboardItem, SyncError> {
        self.clip.lock().unwrap().mark_synced(text);
        self.client.push_clipboard(text, &self.device_id, &self.device_name)
    }

    /// Tray: put the latest remote clip back on the clipboard.
    pub fn copy_last_remote_clip(&self) -> bool {
        let mut clip = self.clip.lock().unwrap();
        let Some(text) = clip.last_remote().map(|c| crate::clipboard::clip_text(c).to_string()) else {
            return false;
        };
        clip.mark_synced(&text);
        drop(clip);
        self.sink.write_clipboard(&text);
        true
    }

    // ---- Plover Drop ----

    fn incoming_drop(self: &Arc<Self>, d: &FileDrop, live: bool) {
        if !d.is_for(&self.device_id) || !self.drops.claim(&d.id) {
            return;
        }
        let d = d.clone();
        log(&format!(
            "incoming drop {} '{}' ({} bytes) from {}{}",
            d.id,
            d.filename,
            d.size_bytes,
            d.sender(),
            if live { "" } else { " [catch-up]" }
        ));
        self.spawn("drop-recv", move |me| match me.drops.download(&me.client, &d) {
            Ok(path) => {
                log(&format!("saved drop {} -> {}", d.id, path.display()));
                let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                me.sink.notify(&format!("Plover Drop: {name}"), &format!("{name} from {}", d.sender()));
            }
            Err(e) => {
                log(&format!("drop {} failed: {e}", d.id));
                if let DropError::Sync(_) = e {
                    me.drops.unclaim(&d.id); // network: retry on next snapshot
                } else {
                    me.sink.notify("Plover Drop failed", &format!("{} from {}: {e}", d.filename, d.sender()));
                }
            }
        });
    }

    /// Uploads files in the background (drag-and-drop onto the buddy).
    pub fn send_files(self: &Arc<Self>, paths: Vec<PathBuf>) {
        self.spawn("drop-send", move |me| {
            let mut sent = Vec::new();
            for p in &paths {
                match me.client.upload_file(p, &me.device_id, &me.device_name, None) {
                    Ok(d) => {
                        log(&format!("sent {} as drop {} ({} bytes)", p.display(), d.id, d.size_bytes));
                        sent.push(d.filename);
                    }
                    Err(e) => {
                        log(&format!("send {} failed: {e}", p.display()));
                        me.sink.notify("Plover Drop failed", &format!("{}: {e}", p.display()));
                    }
                }
            }
            match sent.len() {
                0 => {}
                1 => me.sink.notify("Plover Drop", &format!("Sent {} to your devices", sent[0])),
                n => me.sink.notify("Plover Drop", &format!("Sent {n} files to your devices")),
            }
        });
    }

    // ---- Link Handoff ----

    fn incoming_handoff(&self, h: &LinkHandoff, fresh: bool) {
        if !h.is_for(&self.device_id) {
            return;
        }
        {
            let mut seen = self.handoffs_seen.lock().unwrap();
            if seen.iter().any(|x| x == &h.id) {
                return;
            }
            seen.push_back(h.id.clone());
            if seen.len() > 128 {
                seen.pop_front();
            }
        }
        let valid = validate_url(&h.url);
        let Ok(url) = valid else {
            if fresh {
                log(&format!("rejected handoff {} from {}: {:?}", h.id, h.sender(), valid.err()));
                self.sink.notify("Plover Handoff blocked", &format!("{} sent a link that isn't a web page", h.sender()));
            }
            return;
        };
        {
            let mut last = self.last_handoff.lock().unwrap();
            if last.as_ref().is_none_or(|l| h.created_at >= l.created_at) {
                *last = Some(LinkHandoff { url: url.clone(), ..h.clone() });
            }
        }
        if !fresh {
            return;
        }
        let label = h.title.as_deref().filter(|t| !t.trim().is_empty()).unwrap_or(&url);
        log(&format!("handoff from {}: {url}", h.sender()));
        self.sink.notify(&format!("Handoff from {}", h.sender()), label);
        if self.auto_open_handoff {
            self.sink.open_url(&url);
        }
    }

    /// Tray: open the latest handoff (re-validated).
    pub fn open_last_handoff(&self) -> bool {
        match self.last_handoff().map(|h| validate_url(&h.url)) {
            Some(Ok(url)) => {
                self.sink.open_url(&url);
                true
            }
            _ => false,
        }
    }
}
