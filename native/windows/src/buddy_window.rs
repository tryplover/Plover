//! Floating Plover buddy pill: a per-pixel-alpha layered window
//! (`WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_LAYERED`)
//! showing the bird + countdown. Drag it anywhere; on release it snaps to the
//! nearest corner of that monitor. Click opens the quick status menu,
//! double-click toggles focus.

use crate::buddy::{self, BuddyState};
use crate::gfx::*;
use crate::win::*;
use std::cell::RefCell;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Instant;
use windows::core::w;
use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::Input::KeyboardAndMouse::{ReleaseCapture, SetCapture};
use windows::Win32::UI::Shell::{DragAcceptFiles, DragFinish, DragQueryFileW, HDROP};
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Debug, Clone, PartialEq)]
pub struct PillInfo {
    pub state: BuddyState,
    pub line1: String,
    pub line2: String,
}

struct Pill {
    hwnd: isize,
    controller: isize,
    info: PillInfo,
    born: Instant,
    drag: Option<(POINT, POINT, bool)>, // (cursor at press, window origin, moved)
}

thread_local! {
    static PILL: RefCell<Option<Pill>> = const { RefCell::new(None) };
}

/// Files dropped on the buddy, waiting for the controller to upload them.
static DROPPED: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

/// Takes the paths queued by `WM_DROPFILES`.
pub fn take_dropped() -> Vec<PathBuf> {
    std::mem::take(&mut *DROPPED.lock().unwrap())
}

const WM_COPYGLOBALDATA: u32 = 0x0049;

/// Lets Explorer drop files on the buddy (Plover Drop). Plover often runs
/// elevated for the hosts layer, and UIPI would otherwise silently block
/// drag-and-drop from the non-elevated shell.
fn accept_drops(hwnd: HWND) {
    unsafe {
        for m in [WM_DROPFILES, WM_COPYDATA, WM_COPYGLOBALDATA] {
            let _ = ChangeWindowMessageFilterEx(hwnd, m, MSGFLT_ALLOW, None);
        }
        DragAcceptFiles(hwnd, true);
    }
}

fn dropped_paths(hdrop: HDROP) -> Vec<PathBuf> {
    unsafe {
        let n = DragQueryFileW(hdrop, u32::MAX, None);
        let mut out = Vec::new();
        for i in 0..n {
            let len = DragQueryFileW(hdrop, i, None) as usize;
            let mut buf = vec![0u16; len + 1];
            let got = DragQueryFileW(hdrop, i, Some(&mut buf)) as usize;
            out.push(PathBuf::from(String::from_utf16_lossy(&buf[..got])));
        }
        DragFinish(hdrop);
        out
    }
}

const BASE_W: f32 = 196.0;
const BASE_H: f32 = 64.0;
const MARGIN: i32 = 16;

pub fn create(controller: isize) -> Option<isize> {
    let name = wide("PloverBuddyPill");
    register_class(&name, Some(wndproc));
    let hwnd = unsafe {
        CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_LAYERED,
            w!("PloverBuddyPill"),
            w!("Plover"),
            WS_POPUP,
            0,
            0,
            BASE_W as i32,
            BASE_H as i32,
            None,
            None,
            Some(hinstance()),
            None,
        )
        .ok()?
    };
    PILL.with(|p| {
        *p.borrow_mut() = Some(Pill {
            hwnd: hwnd.0 as isize,
            controller,
            info: PillInfo { state: BuddyState::Idle, line1: "Plover".into(), line2: "Resting".into() },
            born: Instant::now(),
            drag: None,
        })
    });
    let (w, h) = size(hwnd);
    let wa = work_area(hwnd);
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            Some(HWND_TOPMOST),
            wa.right - w - MARGIN,
            wa.bottom - h - MARGIN,
            w,
            h,
            SWP_NOACTIVATE,
        );
        let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        SetTimer(Some(hwnd), 1, 100, None);
    }
    accept_drops(hwnd);
    render();
    Some(hwnd.0 as isize)
}

pub fn set_info(info: PillInfo) {
    let changed = PILL.with(|p| {
        let mut b = p.borrow_mut();
        match b.as_mut() {
            Some(pill) if pill.info != info => {
                pill.info = info;
                true
            }
            _ => false,
        }
    });
    if changed {
        render();
    }
}

pub fn destroy() {
    if let Some(h) = PILL.with(|p| p.borrow_mut().take().map(|p| p.hwnd)) {
        unsafe {
            let _ = DestroyWindow(HWND(h as *mut _));
        }
    }
}

fn size(hwnd: HWND) -> (i32, i32) {
    let k = dpi_scale(hwnd);
    ((BASE_W * k) as i32, (BASE_H * k) as i32)
}

fn work_area(hwnd: HWND) -> RECT {
    unsafe {
        let mon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        let _ = GetMonitorInfoW(mon, &mut mi);
        mi.rcWork
    }
}

/// Snap to the nearest corner of the monitor's work area.
fn snap(hwnd: HWND) {
    let mut r = RECT::default();
    unsafe {
        let _ = GetWindowRect(hwnd, &mut r);
    }
    let wa = work_area(hwnd);
    let (w, h) = (r.right - r.left, r.bottom - r.top);
    let cx = (r.left + r.right) / 2;
    let cy = (r.top + r.bottom) / 2;
    let x = if cx < (wa.left + wa.right) / 2 { wa.left + MARGIN } else { wa.right - w - MARGIN };
    let y = if cy < (wa.top + wa.bottom) / 2 { wa.top + MARGIN } else { wa.bottom - h - MARGIN };
    unsafe {
        let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), x, y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
    }
}

fn render() {
    let Some((hwnd, info, t)) = PILL.with(|p| {
        p.borrow().as_ref().map(|pill| (HWND(pill.hwnd as *mut _), pill.info.clone(), pill.born.elapsed().as_secs_f32()))
    }) else {
        return;
    };
    let (w, h) = size(hwnd);
    let k = dpi_scale(hwnd);
    unsafe {
        let screen = GetDC(None);
        let mem = CreateCompatibleDC(Some(screen));
        let bi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
        let Ok(dib) = CreateDIBSection(Some(mem), &bi, DIB_RGB_COLORS, &mut bits, None, 0) else {
            let _ = DeleteDC(mem);
            ReleaseDC(None, screen);
            return;
        };
        let old = SelectObject(mem, dib.into());
        {
            let bmp = Bitmap::over(w, h, w * 4, bits as *mut u8);
            let c = Canvas::from_bitmap(&bmp);
            c.clear(0x00000000);
            paint_pill(&c, k, w as f32, h as f32, &info, t);
        }
        let mut r = RECT::default();
        let _ = GetWindowRect(hwnd, &mut r);
        let dst = POINT { x: r.left, y: r.top };
        let sz = SIZE { cx: w, cy: h };
        let src = POINT { x: 0, y: 0 };
        let blend = BLENDFUNCTION { BlendOp: AC_SRC_OVER as u8, BlendFlags: 0, SourceConstantAlpha: 255, AlphaFormat: AC_SRC_ALPHA as u8 };
        let _ = UpdateLayeredWindow(hwnd, Some(screen), Some(&dst), Some(&sz), Some(mem), Some(&src), COLORREF(0), Some(&blend), ULW_ALPHA);
        SelectObject(mem, old);
        let _ = DeleteObject(dib.into());
        let _ = DeleteDC(mem);
        ReleaseDC(None, screen);
    }
}

unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_MOUSEACTIVATE => LRESULT(MA_NOACTIVATE as isize),
        WM_TIMER => {
            render();
            LRESULT(0)
        }
        WM_LBUTTONDOWN => {
            let mut cur = POINT::default();
            let _ = GetCursorPos(&mut cur);
            let mut r = RECT::default();
            let _ = GetWindowRect(hwnd, &mut r);
            PILL.with(|p| {
                if let Some(pill) = p.borrow_mut().as_mut() {
                    pill.drag = Some((cur, POINT { x: r.left, y: r.top }, false));
                }
            });
            SetCapture(hwnd);
            LRESULT(0)
        }
        WM_MOUSEMOVE => {
            let drag = PILL.with(|p| p.borrow().as_ref().and_then(|pill| pill.drag));
            if let Some((start, origin, moved)) = drag {
                let mut cur = POINT::default();
                let _ = GetCursorPos(&mut cur);
                let (dx, dy) = (cur.x - start.x, cur.y - start.y);
                if moved || dx.abs() > 4 || dy.abs() > 4 {
                    let _ = SetWindowPos(hwnd, None, origin.x + dx, origin.y + dy, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
                    PILL.with(|p| {
                        if let Some(pill) = p.borrow_mut().as_mut() {
                            pill.drag = Some((start, origin, true));
                        }
                    });
                }
            }
            LRESULT(0)
        }
        WM_LBUTTONUP => {
            let _ = ReleaseCapture();
            let (drag, controller) = PILL.with(|p| {
                let mut b = p.borrow_mut();
                let pill = b.as_mut().unwrap();
                (pill.drag.take(), pill.controller)
            });
            match drag {
                Some((_, _, true)) => snap(hwnd),
                Some(_) => post_cmd(controller, CMD_BUDDY_MENU),
                None => {}
            }
            LRESULT(0)
        }
        WM_LBUTTONDBLCLK => {
            let controller = PILL.with(|p| p.borrow().as_ref().map(|x| x.controller).unwrap_or(0));
            post_cmd(controller, CMD_TOGGLE_FOCUS);
            LRESULT(0)
        }
        WM_RBUTTONUP => {
            let controller = PILL.with(|p| p.borrow().as_ref().map(|x| x.controller).unwrap_or(0));
            post_cmd(controller, CMD_BUDDY_MENU);
            LRESULT(0)
        }
        WM_DROPFILES => {
            let files: Vec<PathBuf> = dropped_paths(HDROP(wp.0 as *mut _)).into_iter().filter(|p| p.is_file()).collect();
            if !files.is_empty() {
                DROPPED.lock().unwrap().extend(files);
                let controller = PILL.with(|p| p.borrow().as_ref().map(|x| x.controller).unwrap_or(0));
                post_cmd(controller, CMD_SEND_DROPPED);
            }
            LRESULT(0)
        }
        WM_DPICHANGED => {
            let (w, h) = size(hwnd);
            let _ = SetWindowPos(hwnd, None, 0, 0, w, h, SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
            render();
            LRESULT(0)
        }
        _ => DefWindowProcW(hwnd, msg, wp, lp),
    }
}

pub const PILL_SIZE: (f32, f32) = (BASE_W, BASE_H);

/// Paint the pill onto any canvas (also used by `--render-preview`).
pub fn paint_pill(c: &Canvas, k: f32, wf: f32, hf: f32, info: &PillInfo, t: f32) {
    let inset = 2.0 * k;
    c.fill_round_rect(inset, inset, wf - inset * 2.0, hf - inset * 2.0, (hf - inset * 2.0) / 2.0, with_alpha(CREAM, 0.97));
    c.stroke_round_rect(inset, inset, wf - inset * 2.0, hf - inset * 2.0, (hf - inset * 2.0) / 2.0, SAND, 1.5 * k);
    let bh = hf - 10.0 * k;
    buddy::draw(c, info.state, 10.0 * k, 4.0 * k, bh, t);
    let tx = 10.0 * k + bh * (buddy::VIEW_W / buddy::VIEW_H) + 8.0 * k;
    let tw = wf - tx - 14.0 * k;
    c.text(&info.line1, tx, 9.0 * k, tw, 24.0 * k, 15.0 * k, true, FOREST, 0);
    c.text(&info.line2, tx, 31.0 * k, tw, 22.0 * k, 12.0 * k, false, SAGE, 0);
}
