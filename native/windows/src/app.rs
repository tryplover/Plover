//! GUI daemon: controller window, foreground watcher, enforcement loop.
//!
//! One UI thread owns every window. Sync and context threads only post
//! messages to the hidden controller window. The foreground watcher is a
//! `SetWinEventHook(EVENT_SYSTEM_FOREGROUND)` plus a 500 ms reconciliation
//! timer, so missed events are corrected within half a second.

use crate::blocker::{decide, Enforcer, Verdict};
use crate::buddy::BuddyState;
use crate::buddy_window::{self, PillInfo};
use crate::clipboard;
use crate::context::{self, ContextMonitor};
use crate::continuity::{Continuity, ContinuityConfig, ContinuitySink};
use crate::hosts::HostsManager;
use crate::shield_window::{self, ShieldInfo};
use crate::state::{format_mmss, now_ms, BlockingMode};
use crate::sync::{patches, Heartbeat, Link, SyncClient, SyncWorker};
use crate::tray::{self, MenuModel, Tray};
use crate::win::*;
use std::cell::RefCell;
use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK};
use windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
use windows::Win32::UI::Input::KeyboardAndMouse::{RegisterHotKey, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::*;

pub struct AppConfig {
    pub client: SyncClient,
    pub device_id: String,
    pub device_name: String,
    /// None = hosts layer disabled.
    pub hosts_path: Option<PathBuf>,
    pub flush_dns: bool,
    pub suspend_blocked: bool,
    pub headless: bool,
    pub status_file: Option<PathBuf>,
    pub focus_all_minutes: Option<u64>,
    pub task: Option<String>,
    pub run_for: Option<Duration>,
    /// Plover Continuity: Universal Clipboard on (`--no-clipboard-sync` = off).
    pub clipboard_sync: bool,
    /// Open incoming handoff links automatically (`--auto-open-handoff`).
    pub auto_open_handoff: bool,
    /// Where incoming Plover Drop files are saved.
    pub drops_dir: PathBuf,
}

/// Work the sync threads hand to the UI thread.
enum UiAction {
    WriteClipboard(String),
    Notify(String, String),
    OpenUrl(String),
}

static UI_QUEUE: Mutex<VecDeque<UiAction>> = Mutex::new(VecDeque::new());

/// `ContinuitySink` for the daemon: queue + `WM_APP_CONTINUITY`, so
/// clipboard writes happen on the thread that owns the controller window.
struct GuiSink;

impl GuiSink {
    fn push(a: UiAction) {
        UI_QUEUE.lock().unwrap().push_back(a);
        unsafe {
            let _ = PostMessageW(Some(HWND(controller() as *mut _)), WM_APP_CONTINUITY, WPARAM(0), LPARAM(0));
        }
    }
}

impl ContinuitySink for GuiSink {
    fn write_clipboard(&self, text: &str) {
        Self::push(UiAction::WriteClipboard(text.to_string()));
    }
    fn notify(&self, title: &str, body: &str) {
        Self::push(UiAction::Notify(title.to_string(), body.to_string()));
    }
    fn open_url(&self, url: &str) {
        Self::push(UiAction::OpenUrl(url.to_string()));
    }
}

static CONTROLLER: AtomicIsize = AtomicIsize::new(0);
const TIMER_RECONCILE: usize = 1;
const TIMER_EXIT: usize = 2;
const TIMER_CLIP_POLL: usize = 3;
const HOTKEY_TOGGLE: i32 = 1;

struct Blocked {
    hwnd: isize,
    pid: u32,
    exe: String,
}

struct App {
    cfg: AppConfig,
    worker: Arc<SyncWorker>,
    monitor: Arc<ContextMonitor>,
    enforcer: Enforcer,
    tray: Option<Tray>,
    blocked: Option<Blocked>,
    shield_active: Arc<AtomicBool>,
    capability: Arc<Mutex<String>>,
    last_status: String,
    last_log: String,
    last_tip: String,
    hook: Option<HWINEVENTHOOK>,
    taskbar_created: u32,
    continuity: Arc<Continuity>,
    /// `AddClipboardFormatListener` worked; otherwise poll the sequence number.
    clip_listener: bool,
    clip_seq: u32,
}

thread_local! {
    static APP: RefCell<Option<App>> = const { RefCell::new(None) };
}

fn controller() -> isize {
    CONTROLLER.load(Ordering::Relaxed)
}

fn log(msg: &str) {
    println!("[plover {}] {msg}", now_ms());
}

pub fn run(cfg: AppConfig) -> i32 {
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
    let n = crate::suspend::recover_journal();
    if n > 0 {
        log(&format!("resumed {n} process(es) left suspended by a previous run"));
    }

    let class = wide("PloverController");
    register_class(&class, Some(controller_proc));
    let hwnd = unsafe {
        CreateWindowExW(
            WINDOW_EX_STYLE(0),
            PCWSTR(class.as_ptr()),
            w!("Plover Controller"),
            WS_OVERLAPPED,
            0,
            0,
            0,
            0,
            None,
            None,
            Some(hinstance()),
            None,
        )
    };
    let Ok(hwnd) = hwnd else {
        eprintln!("failed to create controller window");
        return 1;
    };
    CONTROLLER.store(hwnd.0 as isize, Ordering::Relaxed);

    let worker = SyncWorker::new(cfg.client.clone(), cfg.device_id.clone(), || unsafe {
        let _ = PostMessageW(Some(HWND(controller() as *mut _)), WM_APP_SYNC, WPARAM(0), LPARAM(0));
    });
    let monitor = ContextMonitor::start(Duration::from_millis(1000));
    let hosts = cfg.hosts_path.clone().map(|p| HostsManager::new(p, cfg.flush_dns));
    let enforcer = Enforcer::new(hosts, cfg.suspend_blocked);
    let shield_active = Arc::new(AtomicBool::new(false));
    let capability = Arc::new(Mutex::new(enforcer.capability()));
    {
        let (m, sa, cap, name) = (monitor.clone(), shield_active.clone(), capability.clone(), cfg.device_name.clone());
        worker.set_heartbeat_source(move || Heartbeat {
            name: name.clone(),
            platform: "windows",
            shield_active: sa.load(Ordering::Relaxed),
            blocking_capability: cap.lock().unwrap().clone(),
            screen_context: m.screen_context(),
        });
    }
    let continuity = Continuity::new(
        cfg.client.clone(),
        ContinuityConfig {
            device_id: cfg.device_id.clone(),
            device_name: cfg.device_name.clone(),
            drops_dir: cfg.drops_dir.clone(),
            clipboard_sync: cfg.clipboard_sync,
            auto_open_handoff: cfg.auto_open_handoff,
        },
        Arc::new(GuiSink),
    );
    {
        let c = continuity.clone();
        worker.set_event_hook(move |ev| c.handle(ev));
    }
    let clip_listener = clipboard::add_listener(hwnd);
    if !clip_listener {
        log("clipboard listener unavailable; polling the clipboard every 500 ms");
    }
    unsafe {
        SetTimer(Some(hwnd), TIMER_CLIP_POLL, 500, None);
    }
    if let Some(mins) = cfg.focus_all_minutes {
        let p = patches::start_focus("all", mins, cfg.task.as_deref(), &format!("windows:{}", cfg.device_id));
        if worker.patch_blocking(p) {
            log(&format!("started {mins} min Block-ALL focus on all devices via {}", cfg.client.hub));
        } else {
            log(&format!("hub unreachable; started {mins} min Block-ALL focus locally (will sync when back)"));
        }
    }
    worker.start();

    let tray = if cfg.headless {
        None
    } else {
        shield_window::init(hwnd.0 as isize);
        buddy_window::create(hwnd.0 as isize);
        Some(Tray::new(hwnd.0 as isize))
    };
    let hook = unsafe {
        let h = SetWinEventHook(
            EVENT_SYSTEM_FOREGROUND,
            EVENT_SYSTEM_FOREGROUND,
            None,
            Some(on_foreground),
            0,
            0,
            WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS,
        );
        (!h.is_invalid()).then_some(h)
    };
    unsafe {
        SetTimer(Some(hwnd), TIMER_RECONCILE, 500, None);
        if let Some(d) = cfg.run_for {
            SetTimer(Some(hwnd), TIMER_EXIT, d.as_millis() as u32, None);
        }
        if !cfg.headless {
            // Ctrl+Alt+P toggles a 25-minute Block-ALL focus.
            let _ = RegisterHotKey(Some(hwnd), HOTKEY_TOGGLE, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, 'P' as u32);
        }
    }
    let taskbar_created = unsafe { RegisterWindowMessageW(w!("TaskbarCreated")) };
    log(&format!(
        "continuity: clipboard={} auto-open-handoff={} drops={}",
        cfg.clipboard_sync,
        cfg.auto_open_handoff,
        cfg.drops_dir.display()
    ));
    log(&format!(
        "daemon up: device={} hub={} mode={} hosts={} suspend={} hook={}",
        cfg.device_id,
        cfg.client.hub,
        if cfg.headless { "headless" } else { "gui" },
        cfg.hosts_path.as_ref().map(|p| p.display().to_string()).unwrap_or_else(|| "off".into()),
        cfg.suspend_blocked,
        hook.is_some()
    ));
    APP.with(|a| {
        *a.borrow_mut() = Some(App {
            cfg,
            worker,
            monitor,
            enforcer,
            tray,
            blocked: None,
            shield_active,
            capability,
            last_status: String::new(),
            last_log: String::new(),
            last_tip: String::new(),
            hook,
            taskbar_created,
            continuity,
            clip_listener,
            clip_seq: clipboard::sequence_number(),
        })
    });
    with_app(|a| a.reconcile());

    unsafe {
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    shutdown();
    0
}

/// Run `f` on the app unless it's already borrowed (re-entrant message).
fn with_app<R>(f: impl FnOnce(&mut App) -> R) -> Option<R> {
    APP.with(|a| match a.try_borrow_mut() {
        Ok(mut g) => g.as_mut().map(f),
        Err(_) => None,
    })
}

fn shutdown() {
    shield_window::hide();
    buddy_window::destroy();
    let app = APP.with(|a| a.borrow_mut().take());
    if let Some(mut app) = app {
        clipboard::remove_listener(HWND(controller() as *mut _));
        if let Some(h) = app.hook.take() {
            unsafe {
                let _ = UnhookWinEvent(h);
            }
        }
        app.enforcer.release_all();
        app.shield_active.store(false, Ordering::Relaxed);
        // Best-effort final heartbeat so other devices see the shield is down.
        let hb = Heartbeat {
            name: app.cfg.device_name.clone(),
            platform: "windows",
            shield_active: false,
            blocking_capability: app.enforcer.capability(),
            screen_context: app.monitor.screen_context(),
        };
        let _ = app.cfg.client.heartbeat(&app.cfg.device_id, &hb);
        app.worker.stop();
        app.monitor.stop();
        if let Some(mut t) = app.tray.take() {
            t.remove();
        }
        app.write_status(true);
        log("daemon stopped; hosts block removed, all processes resumed");
    }
    crate::safety::emergency_cleanup("exit");
}

unsafe extern "system" fn on_foreground(
    _h: HWINEVENTHOOK,
    _event: u32,
    _hwnd: HWND,
    _id_object: i32,
    _id_child: i32,
    _thread: u32,
    _time: u32,
) {
    with_app(|a| a.reconcile());
}

unsafe extern "system" fn controller_proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_TIMER if wp.0 == TIMER_RECONCILE => {
            with_app(|a| a.reconcile());
            LRESULT(0)
        }
        WM_TIMER if wp.0 == TIMER_EXIT => {
            log("--run-for elapsed; exiting");
            PostQuitMessage(0);
            LRESULT(0)
        }
        WM_CLIPBOARDUPDATE => {
            with_app(|a| a.local_clipboard_changed());
            LRESULT(0)
        }
        WM_TIMER if wp.0 == TIMER_CLIP_POLL => {
            with_app(|a| {
                if !a.clip_listener && clipboard::sequence_number() != a.clip_seq {
                    a.local_clipboard_changed();
                }
            });
            LRESULT(0)
        }
        WM_APP_CONTINUITY => {
            let actions: Vec<UiAction> = UI_QUEUE.lock().unwrap().drain(..).collect();
            for act in actions {
                with_app(|a| a.ui_action(act));
            }
            LRESULT(0)
        }
        WM_APP_SYNC => {
            with_app(|a| a.reconcile());
            LRESULT(0)
        }
        WM_HOTKEY if wp.0 as i32 == HOTKEY_TOGGLE => {
            post_cmd(hwnd.0 as isize, CMD_TOGGLE_FOCUS);
            LRESULT(0)
        }
        WM_APP_TRAY => {
            let ev = (lp.0 & 0xFFFF) as u32;
            if ev == WM_RBUTTONUP || ev == WM_LBUTTONUP || ev == WM_CONTEXTMENU {
                post_cmd(hwnd.0 as isize, CMD_BUDDY_MENU);
            }
            LRESULT(0)
        }
        WM_APP_CMD => {
            handle_cmd(wp.0);
            LRESULT(0)
        }
        WM_CLOSE | WM_ENDSESSION => {
            PostQuitMessage(0);
            LRESULT(0)
        }
        m if m != 0 && with_app(|a| a.taskbar_created == m).unwrap_or(false) => {
            with_app(|a| {
                if let Some(t) = &mut a.tray {
                    t.add("Plover");
                }
                a.last_tip.clear();
            });
            LRESULT(0)
        }
        _ => DefWindowProcW(hwnd, msg, wp, lp),
    }
}

fn handle_cmd(cmd: usize) {
    if cmd == CMD_BUDDY_MENU {
        // Copy what the menu needs, release the borrow, then run the modal menu.
        let Some(model) = with_app(|a| a.menu_model()) else { return };
        let chosen = tray::show_menu(controller(), &model);
        if chosen != 0 {
            post_cmd(controller(), chosen);
        }
        return;
    }
    if cmd == CMD_QUIT {
        unsafe { PostQuitMessage(0) };
        return;
    }
    with_app(|a| a.command(cmd));
}

impl App {
    fn by(&self) -> String {
        format!("windows:{}", self.cfg.device_id)
    }

    fn menu_model(&self) -> MenuModel {
        let st = self.worker.state();
        let now = now_ms();
        let active = st.effective_focus(now);
        let link = match self.worker.link() {
            Link::Live => "hub live",
            Link::Polling => "hub polling",
            Link::Offline => "offline",
            Link::Connecting => "connecting",
        };
        let status = if active {
            format!(
                "Focus on · {} · {} · {link}",
                if st.blocking_mode == BlockingMode::All { "Block all" } else { "Blocklist" },
                st.remaining_ms(now).map(format_mmss).unwrap_or_else(|| "no timer".into()),
            )
        } else {
            format!("Plover is resting · {link}")
        };
        let c = &self.continuity;
        MenuModel {
            status,
            focus_active: active,
            mode_all: st.blocking_mode == BlockingMode::All,
            clipboard_sync: c.clipboard_sync(),
            last_clip_from: c.last_remote_clip().map(|x| x.sender().to_string()),
            last_handoff: c.last_handoff().map(|h| {
                let label = h.title.clone().filter(|t| !t.trim().is_empty()).unwrap_or(h.url.clone());
                label.chars().take(40).collect()
            }),
        }
    }

    /// `WM_CLIPBOARDUPDATE` (or poll): read and maybe push.
    fn local_clipboard_changed(&mut self) {
        self.clip_seq = clipboard::sequence_number();
        if !self.continuity.clipboard_sync() || clipboard::is_excluded() {
            return;
        }
        let owner = HWND(controller() as *mut _);
        if let Some(text) = clipboard::read_text(Some(owner)) {
            self.continuity.on_local_clipboard(&text);
        }
    }

    fn ui_action(&mut self, act: UiAction) {
        match act {
            UiAction::WriteClipboard(text) => {
                let owner = HWND(controller() as *mut _);
                if !clipboard::write_text(owner, &text) {
                    log("could not write the Windows clipboard (held by another app)");
                }
                self.clip_seq = clipboard::sequence_number();
            }
            UiAction::Notify(title, body) => {
                log(&format!("notify: {title} — {body}"));
                if let Some(t) = &mut self.tray {
                    t.balloon(&title, &body);
                }
            }
            UiAction::OpenUrl(url) => {
                if let Err(e) = crate::handoff::open_url(&url) {
                    log(&format!("refused to open handoff link: {e}"));
                }
            }
        }
    }

    fn command(&mut self, cmd: usize) {
        let by = self.by();
        let st = self.worker.state();
        let active = st.effective_focus(now_ms());
        match cmd {
            CMD_START_ALL => self.worker.patch(patches::start_focus("all", 25, self.cfg.task.as_deref(), &by)),
            CMD_START_BLOCKLIST => {
                self.worker.patch(patches::start_focus("blocklist", 25, self.cfg.task.as_deref(), &by))
            }
            CMD_TOGGLE_FOCUS => {
                if active {
                    self.worker.patch(patches::end_focus(&by))
                } else {
                    self.worker.patch(patches::start_focus("all", 25, self.cfg.task.as_deref(), &by))
                }
            }
            CMD_TOGGLE_MODE => {
                let next = if st.blocking_mode == BlockingMode::All { "blocklist" } else { "all" };
                self.worker.patch(patches::set_mode(next, &by));
            }
            CMD_END_FOCUS => {
                log("ending focus on all devices");
                self.worker.patch(patches::end_focus(&by));
            }
            CMD_BACK_TO_WORK => self.back_to_work(),
            CMD_COPY_LAST_CLIP => {
                if !self.continuity.copy_last_remote_clip() {
                    log("no remote clip yet");
                }
            }
            CMD_OPEN_HANDOFF => {
                if !self.continuity.open_last_handoff() {
                    log("no handoff link yet");
                }
            }
            CMD_TOGGLE_CLIPBOARD => {
                let on = !self.continuity.clipboard_sync();
                self.continuity.set_clipboard_sync(on);
                if on {
                    // Don't push whatever was copied while it was off.
                    self.clip_seq = clipboard::sequence_number();
                }
            }
            CMD_OPEN_DROPS => {
                let dir = self.continuity.drops_dir().to_path_buf();
                let _ = std::fs::create_dir_all(&dir);
                let w = wide(&dir.to_string_lossy());
                unsafe {
                    ShellExecuteW(None, w!("open"), PCWSTR(w.as_ptr()), None, None, SW_SHOWNORMAL);
                }
            }
            CMD_SEND_DROPPED => {
                let files = buddy_window::take_dropped();
                if !files.is_empty() {
                    log(&format!("{} file(s) dropped on the buddy; sending", files.len()));
                    self.continuity.send_files(files);
                }
            }
            CMD_OPEN_HUB => unsafe {
                let url = wide(&self.cfg.client.hub);
                ShellExecuteW(None, w!("open"), PCWSTR(url.as_ptr()), None, None, SW_SHOWNORMAL);
            },
            _ => {}
        }
        self.reconcile();
    }

    /// Minimise the blocked window and drop the shield.
    fn back_to_work(&mut self) {
        if let Some(b) = self.blocked.take() {
            let hwnd = HWND(b.hwnd as *mut _);
            unsafe {
                let _ = ShowWindowAsync(hwnd, SW_MINIMIZE);
            }
            // A suspended process can't process the minimise; thaw it just
            // long enough to handle it, then freeze it again.
            if let Some(s) = &mut self.enforcer.suspend {
                if s.is_suspended(b.pid) {
                    let _ = s.resume(b.pid);
                    std::thread::sleep(Duration::from_millis(200));
                    let _ = s.suspend(b.pid);
                }
            }
            log(&format!("back to work: minimised {}", b.exe));
        }
        shield_window::hide();
    }

    fn reconcile(&mut self) {
        let now = now_ms();
        let (state, link, err) = self.worker.snapshot();
        let status = self.enforcer.reconcile(&state, now);
        let active = status.armed;

        if !active {
            if self.blocked.take().is_some() || shield_window::is_visible() {
                shield_window::hide();
            }
        } else if let Some(fg) = context::foreground_target() {
            let own = fg.target.pid == std::process::id();
            if !own {
                let mut target = fg.target.clone();
                if target.url_host.is_none() {
                    target.url_host = self.monitor.url_host_for(fg.hwnd, &target.title);
                }
                match decide(&state, &target, now) {
                    Verdict::Block(reason) => {
                        let first = self.blocked.as_ref().map(|b| b.hwnd) != Some(fg.hwnd);
                        if first {
                            log(&format!("BLOCK {} ({}) — {}", target.exe_name, target.title, reason.describe()));
                        }
                        if !self.cfg.headless {
                            shield_window::show(ShieldInfo {
                                blocked_app: target.exe_name.clone(),
                                reason: reason.describe(),
                                task: state.task_title.clone(),
                                step: state.step_title.clone(),
                                ends_at: state.ends_at,
                            });
                        }
                        if self.enforcer.suspend.is_some() && self.enforcer.suspend_pid(target.pid) && first {
                            log(&format!("suspended pid {} ({})", target.pid, target.exe_name));
                        }
                        self.blocked = Some(Blocked { hwnd: fg.hwnd, pid: target.pid, exe: target.exe_name.clone() });
                    }
                    Verdict::Allow(_) => {
                        if self.blocked.take().is_some() {
                            shield_window::hide();
                        }
                    }
                }
            }
        }
        // The blocked window went away (closed / minimised) -> drop the shield.
        if let Some(b) = &self.blocked {
            let hwnd = HWND(b.hwnd as *mut _);
            let gone = unsafe { !IsWindow(Some(hwnd)).as_bool() || IsIconic(hwnd).as_bool() };
            if gone {
                self.blocked = None;
                shield_window::hide();
            }
        }

        let shield_on = active && (self.blocked.is_some() || shield_window::is_visible());
        let was = self.shield_active.swap(shield_on, Ordering::Relaxed);
        *self.capability.lock().unwrap() = self.enforcer.capability();
        if was != shield_on {
            self.worker.nudge_heartbeat();
        }

        // UI surfaces.
        let mode = if state.blocking_mode == BlockingMode::All { "Block all" } else { "Blocklist" };
        let link_s = match link {
            Link::Live => "",
            Link::Polling => " · polling",
            Link::Offline => " · offline",
            Link::Connecting => " · connecting",
        };
        let (bstate, line1, line2) = if active {
            let left = state.remaining_ms(now).map(format_mmss).unwrap_or_else(|| "on".into());
            (
                if shield_on { BuddyState::Nudging } else { BuddyState::Focus },
                format!("Focus {left}"),
                format!("{mode}{link_s}"),
            )
        } else {
            (BuddyState::Idle, "Plover".into(), format!("Resting{link_s}"))
        };
        if !self.cfg.headless {
            buddy_window::set_info(PillInfo { state: bstate, line1: line1.clone(), line2: line2.clone() });
            if shield_on {
                shield_window::raise();
            }
            let tip = format!("Plover — {line1} · {line2}");
            if tip != self.last_tip {
                if let Some(t) = &mut self.tray {
                    t.update(&tip, bstate);
                }
                self.last_tip = tip;
            }
        }

        let summary = format!(
            "focus={} mode={} shield={} hosts=[{}] suspended={} link={:?} rev={}",
            active, mode, shield_on, status.hosts, status.suspended, link, state.revision
        );
        if summary != self.last_log {
            log(&summary);
            if let Some(e) = &err {
                if link != Link::Live {
                    log(&format!("hub: {e}"));
                }
            }
            self.last_log = summary;
        }
        self.write_status(false);
    }

    fn write_status(&mut self, stopped: bool) {
        let Some(path) = &self.cfg.status_file else { return };
        let now = now_ms();
        let (state, link, err) = self.worker.snapshot();
        let active = state.effective_focus(now) && !stopped;
        let v = serde_json::json!({
            "running": !stopped,
            "deviceId": self.cfg.device_id,
            "hub": self.cfg.client.hub,
            "link": format!("{link:?}"),
            "lastError": err,
            "revision": state.revision,
            "focusActive": active,
            "blockingMode": state.blocking_mode,
            "endsAt": state.ends_at,
            "shieldActive": self.shield_active.load(Ordering::Relaxed) && !stopped,
            "blockedApp": self.blocked.as_ref().map(|b| b.exe.clone()),
            "blockingCapability": self.enforcer.capability(),
            "hostsDomains": crate::blocker::hosts_domains(&state, now),
            "suspended": self.enforcer.suspend.as_ref().map(|s| s.pids()).unwrap_or_default(),
        });
        let text = serde_json::to_string_pretty(&v).unwrap_or_default();
        if text != self.last_status {
            let tmp = path.with_extension("tmp");
            if std::fs::write(&tmp, &text).is_ok() {
                let _ = std::fs::rename(&tmp, path);
            }
            self.last_status = text;
        }
    }
}
