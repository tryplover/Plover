//! Windows screen-context monitor.
//!
//! * `foreground_target()` — fast path used by the blocker on every foreground
//!   change: HWND -> PID -> image path + window title (no UI Automation).
//! * `ContextMonitor` — background thread (own COM apartment) that also reads
//!   the browser address bar via UI Automation for Chrome/Edge/Brave/Firefox,
//!   falling back to parsing a domain out of the window title. Publishes a
//!   `ScreenContext { source: "win32-uia" }` for heartbeats.
//! * `capture_screen_bmp()` / `infer_screen()` — optional GDI frame grab
//!   posted to an `/api/infer-screen` endpoint.

use crate::blocker::Target;
use crate::state::{normalize_domain, now_ms, ScreenContext};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use windows::core::{BOOL, PWSTR};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, RECT};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Accessibility::{
    CUIAutomation, IUIAutomation, TreeScope_Descendants, UIA_ControlTypePropertyId, UIA_EditControlTypeId,
    UIA_ValueValuePropertyId,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumChildWindows, GetForegroundWindow, GetWindowRect, GetWindowTextLengthW, GetWindowTextW,
    GetWindowThreadProcessId, IsIconic,
};

pub const SOURCE: &str = "win32-uia";

#[derive(Debug, Clone, Default)]
pub struct Foreground {
    pub hwnd: isize,
    pub target: Target,
    pub minimized: bool,
    pub rect: (i32, i32, i32, i32),
}

pub fn process_image_path(pid: u32) -> Option<String> {
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len).is_ok();
        let _ = CloseHandle(h);
        ok.then(|| String::from_utf16_lossy(&buf[..len as usize]))
    }
}

pub fn window_title(hwnd: HWND) -> String {
    unsafe {
        let len = GetWindowTextLengthW(hwnd);
        if len <= 0 {
            return String::new();
        }
        let mut buf = vec![0u16; len as usize + 1];
        let n = GetWindowTextW(hwnd, &mut buf);
        String::from_utf16_lossy(&buf[..n.max(0) as usize])
    }
}

pub fn window_pid(hwnd: HWND) -> u32 {
    let mut pid = 0u32;
    unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
    pid
}

/// UWP apps are hosted by ApplicationFrameHost.exe; the real app owns a child window.
fn resolve_uwp_pid(hwnd: HWND, host_pid: u32) -> u32 {
    struct Ctx {
        host: u32,
        found: u32,
    }
    unsafe extern "system" fn cb(child: HWND, lp: LPARAM) -> BOOL {
        let ctx = &mut *(lp.0 as *mut Ctx);
        let pid = window_pid(child);
        if pid != 0 && pid != ctx.host {
            ctx.found = pid;
            return BOOL(0);
        }
        BOOL(1)
    }
    let mut ctx = Ctx { host: host_pid, found: 0 };
    unsafe {
        let _ = EnumChildWindows(Some(hwnd), Some(cb), LPARAM(&mut ctx as *mut Ctx as isize));
    }
    if ctx.found != 0 {
        ctx.found
    } else {
        host_pid
    }
}

/// Describe a window as a blocker `Target` (no UI Automation; fast).
pub fn describe_window(hwnd: HWND) -> Option<Foreground> {
    if hwnd.0.is_null() {
        return None;
    }
    let mut pid = window_pid(hwnd);
    if pid == 0 {
        return None;
    }
    let mut path = process_image_path(pid).unwrap_or_default();
    if path.to_lowercase().ends_with("applicationframehost.exe") {
        let real = resolve_uwp_pid(hwnd, pid);
        if real != pid {
            pid = real;
            path = process_image_path(pid).unwrap_or(path);
        }
    }
    let title = window_title(hwnd);
    let mut target = Target::new(&path, &title, None);
    target.pid = pid;
    let mut r = RECT::default();
    unsafe {
        let _ = GetWindowRect(hwnd, &mut r);
    }
    Some(Foreground {
        hwnd: hwnd.0 as isize,
        target,
        minimized: unsafe { IsIconic(hwnd).as_bool() },
        rect: (r.left, r.top, r.right, r.bottom),
    })
}

pub fn foreground_target() -> Option<Foreground> {
    describe_window(unsafe { GetForegroundWindow() })
}

/// Pull plausible domains out of free text (window titles).
pub fn domains_in_text(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    for raw in text.split(|c: char| c.is_whitespace() || "|()[]<>\"'«»—–·,;".contains(c)) {
        let raw = raw.split_once("://").map(|(_, r)| r).unwrap_or(raw);
        let raw = raw.split(['/', '?', '#']).next().unwrap_or("");
        let tok = raw.trim_matches(|c: char| !c.is_ascii_alphanumeric());
        if !tok.contains('.') || tok.len() < 4 {
            continue;
        }
        let lower = tok.to_ascii_lowercase();
        let labels: Vec<&str> = lower.split('.').collect();
        let tld = labels.last().copied().unwrap_or("");
        let ok = labels.len() >= 2
            && labels.iter().all(|l| !l.is_empty() && l.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'))
            && (2..=12).contains(&tld.len())
            && tld.chars().all(|c| c.is_ascii_alphabetic());
        if ok {
            if let Some(d) = normalize_domain(&lower) {
                if !out.contains(&d) {
                    out.push(d);
                }
            }
        }
    }
    out
}

/// Host from an address-bar value like `youtube.com/watch?v=1` or `https://x.com/`.
pub fn host_from_address(text: &str) -> Option<String> {
    let t = text.trim();
    if t.is_empty() || t.contains(' ') {
        return None;
    }
    let after_scheme = t.split_once("://").map(|(_, r)| r).unwrap_or(t);
    let host = after_scheme.split(['/', '?', '#']).next().unwrap_or("");
    if !host.contains('.') {
        return None;
    }
    normalize_domain(host)
}

/// Read the browser omnibox through UI Automation. Must run on a COM thread.
pub fn browser_address(uia: &IUIAutomation, hwnd: HWND) -> Option<String> {
    unsafe {
        let el = uia.ElementFromHandle(hwnd).ok()?;
        let cond = uia
            .CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(UIA_EditControlTypeId.0))
            .ok()?;
        let edit = el.FindFirst(TreeScope_Descendants, &cond).ok()?;
        let v = edit.GetCurrentPropertyValue(UIA_ValueValuePropertyId).ok()?;
        let inner = &v.Anonymous.Anonymous;
        if inner.vt != windows::Win32::System::Variant::VT_BSTR {
            return None;
        }
        let s = inner.Anonymous.bstrVal.to_string();
        (!s.is_empty()).then_some(s)
    }
}

#[derive(Debug, Clone, Default)]
pub struct Latest {
    pub hwnd: isize,
    pub title: String,
    pub target: Option<Target>,
    pub context: Option<ScreenContext>,
}

/// Background thread that keeps the richest available context.
pub struct ContextMonitor {
    latest: Mutex<Latest>,
    stop: AtomicBool,
    own_pid: u32,
}

impl ContextMonitor {
    pub fn start(interval: Duration) -> Arc<Self> {
        let me = Arc::new(Self { latest: Mutex::new(Latest::default()), stop: AtomicBool::new(false), own_pid: std::process::id() });
        let t = Arc::clone(&me);
        std::thread::Builder::new()
            .name("plover-context".into())
            .spawn(move || t.run(interval))
            .expect("spawn context thread");
        me
    }

    pub fn stop(&self) {
        self.stop.store(true, Ordering::Relaxed);
    }

    pub fn latest(&self) -> Latest {
        self.latest.lock().unwrap().clone()
    }

    pub fn screen_context(&self) -> Option<ScreenContext> {
        self.latest.lock().unwrap().context.clone()
    }

    /// URL host for `hwnd` if the monitor has read it for the same title.
    pub fn url_host_for(&self, hwnd: isize, title: &str) -> Option<String> {
        let l = self.latest.lock().unwrap();
        if l.hwnd == hwnd && l.title == title {
            l.target.as_ref().and_then(|t| t.url_host.clone())
        } else {
            None
        }
    }

    fn run(self: Arc<Self>, interval: Duration) {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
        let uia: Option<IUIAutomation> = unsafe { CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok() };
        while !self.stop.load(Ordering::Relaxed) {
            if let Some(fg) = foreground_target() {
                if fg.target.pid != self.own_pid {
                    let (same, prev_host) = {
                        let l = self.latest.lock().unwrap();
                        (l.hwnd == fg.hwnd && l.title == fg.target.title, l.target.as_ref().and_then(|t| t.url_host.clone()))
                    };
                    let latest = capture(&fg, uia.as_ref(), same.then_some(prev_host).flatten());
                    *self.latest.lock().unwrap() = latest;
                }
            }
            std::thread::sleep(interval);
        }
    }
}

/// Build a full snapshot (UIA URL for browsers when available).
pub fn capture(fg: &Foreground, uia: Option<&IUIAutomation>, cached_host: Option<String>) -> Latest {
    let mut target = fg.target.clone();
    let confidence;
    if target.is_browser() {
        let host = cached_host.or_else(|| {
            uia.and_then(|u| browser_address(u, HWND(fg.hwnd as *mut _))).and_then(|a| host_from_address(&a))
        });
        match host {
            Some(h) => {
                target.url_host = Some(h);
                confidence = 0.95;
            }
            None => {
                target.url_host = domains_in_text(&target.title).into_iter().next();
                confidence = if target.url_host.is_some() { 0.5 } else { 0.3 };
            }
        }
    } else {
        confidence = if target.exe_name.is_empty() { 0.2 } else { 0.9 };
    }
    let app = if target.exe_name.is_empty() { None } else { Some(target.exe_name.clone()) };
    let ctx = ScreenContext {
        app,
        title: (!target.title.is_empty()).then(|| target.title.chars().take(200).collect()),
        url_host: target.url_host.clone(),
        ocr_snippet: None,
        summary: None,
        source: Some(SOURCE.into()),
        confidence: Some(confidence),
        captured_at: now_ms(),
    };
    Latest { hwnd: fg.hwnd, title: fg.target.title.clone(), target: Some(target), context: Some(ctx) }
}

/// One-shot probe used by `--probe-context` (initialises COM on this thread).
pub fn probe_once() -> Option<Latest> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }
    let uia: Option<IUIAutomation> = unsafe { CoCreateInstance(&CUIAutomation, None, CLSCTX_INPROC_SERVER).ok() };
    let fg = foreground_target()?;
    Some(capture(&fg, uia.as_ref(), None))
}

// ---------------------------------------------------------------------------
// Optional frame capture (GDI) for vision inference.

pub fn capture_screen_bmp(max_width: i32) -> std::io::Result<Vec<u8>> {
    use windows::Win32::Graphics::Gdi::*;
    use windows::Win32::UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN};
    unsafe {
        let sw = GetSystemMetrics(SM_CXSCREEN);
        let sh = GetSystemMetrics(SM_CYSCREEN);
        if sw <= 0 || sh <= 0 {
            return Err(std::io::Error::other("no interactive screen (Session 0?)"));
        }
        let w = sw.min(max_width.max(64));
        let h = (sh as i64 * w as i64 / sw as i64) as i32;
        let screen = GetDC(None);
        if screen.is_invalid() {
            return Err(std::io::Error::other("GetDC failed"));
        }
        let mem = CreateCompatibleDC(Some(screen));
        let bmp = CreateCompatibleBitmap(screen, w, h);
        let old = SelectObject(mem, bmp.into());
        SetStretchBltMode(mem, HALFTONE);
        let ok = StretchBlt(mem, 0, 0, w, h, Some(screen), 0, 0, sw, sh, SRCCOPY).as_bool();
        let stride = ((w * 3 + 3) & !3) as usize;
        let mut pixels = vec![0u8; stride * h as usize];
        let mut bi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: h,
                biPlanes: 1,
                biBitCount: 24,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let lines = GetDIBits(mem, bmp, 0, h as u32, Some(pixels.as_mut_ptr() as *mut _), &mut bi, DIB_RGB_COLORS);
        SelectObject(mem, old);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
        if !ok || lines == 0 {
            return Err(std::io::Error::other("screen capture failed (no interactive desktop?)"));
        }
        let mut out = Vec::with_capacity(54 + pixels.len());
        let file_size = 54 + pixels.len() as u32;
        out.extend_from_slice(b"BM");
        out.extend_from_slice(&file_size.to_le_bytes());
        out.extend_from_slice(&0u32.to_le_bytes());
        out.extend_from_slice(&54u32.to_le_bytes());
        out.extend_from_slice(&40u32.to_le_bytes());
        out.extend_from_slice(&w.to_le_bytes());
        out.extend_from_slice(&h.to_le_bytes());
        out.extend_from_slice(&1u16.to_le_bytes());
        out.extend_from_slice(&24u16.to_le_bytes());
        out.extend_from_slice(&[0u8; 24]);
        out.extend_from_slice(&pixels);
        Ok(out)
    }
}

pub fn base64(data: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut s = String::with_capacity(data.len().div_ceil(3) * 4);
    for c in data.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        s.push(T[(n >> 18) as usize & 63] as char);
        s.push(T[(n >> 12) as usize & 63] as char);
        s.push(if c.len() > 1 { T[(n >> 6) as usize & 63] as char } else { '=' });
        s.push(if c.len() > 2 { T[n as usize & 63] as char } else { '=' });
    }
    s
}

/// POST a captured frame to a vision endpoint (`/api/infer-screen`).
pub fn infer_screen(endpoint: &str, device_id: &str, frame: &[u8], ctx: Option<&ScreenContext>) -> std::io::Result<String> {
    let body = serde_json::json!({
        "deviceId": device_id,
        "platform": "windows",
        "mimeType": "image/bmp",
        "imageBase64": base64(frame),
        "screenContext": ctx,
    });
    let bytes = serde_json::to_vec(&body).map_err(std::io::Error::other)?;
    let resp = crate::http::request(
        "POST",
        endpoint,
        &[("Content-Type", "application/json".into())],
        Some(&bytes),
        Duration::from_secs(30),
    )?;
    if !(200..300).contains(&resp.status) {
        return Err(std::io::Error::other(format!("HTTP {}: {}", resp.status, resp.text())));
    }
    Ok(resp.text())
}
