//! Full-screen Plover Shield: one borderless topmost window per monitor,
//! painted in the Plover palette with the buddy in the `nudging` pose.
//!
//! Buttons post commands to the controller window; this module never touches
//! the controller's state directly (no re-entrancy).

use crate::buddy::{self, BuddyState};
use crate::gfx::*;
use crate::state::format_mmss;
use crate::win::*;
use std::cell::RefCell;
use std::time::Instant;
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::Input::KeyboardAndMouse::{SetFocus, VK_ESCAPE};
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Debug, Clone, Default, PartialEq)]
pub struct ShieldInfo {
    pub blocked_app: String,
    pub reason: String,
    pub task: Option<String>,
    pub step: Option<String>,
    pub ends_at: Option<u64>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Btn {
    BackToWork,
    EndEarly,
    ConfirmEnd,
    KeepGoing,
}

struct ShieldState {
    controller: isize,
    windows: Vec<isize>,
    info: ShieldInfo,
    confirming: bool,
    hover: Option<Btn>,
    buttons: Vec<(isize, Btn, RECT)>,
    born: Instant,
}

thread_local! {
    static SHIELD: RefCell<Option<ShieldState>> = const { RefCell::new(None) };
}

const CLASS: PCWSTR = w!("PloverShieldWindow");
const TIMER_TICK: usize = 1;

pub fn init(controller: isize) {
    let name: Vec<u16> = wide("PloverShieldWindow");
    register_class(&name, Some(wndproc));
    SHIELD.with(|s| {
        *s.borrow_mut() = Some(ShieldState {
            controller,
            windows: Vec::new(),
            info: ShieldInfo::default(),
            confirming: false,
            hover: None,
            buttons: Vec::new(),
            born: Instant::now(),
        })
    });
}

pub fn is_visible() -> bool {
    SHIELD.with(|s| s.borrow().as_ref().is_some_and(|st| !st.windows.is_empty()))
}

pub fn window_handles() -> Vec<isize> {
    SHIELD.with(|s| s.borrow().as_ref().map(|st| st.windows.clone()).unwrap_or_default())
}

fn monitors() -> Vec<RECT> {
    unsafe extern "system" fn cb(_m: HMONITOR, _dc: HDC, r: *mut RECT, lp: LPARAM) -> windows::core::BOOL {
        let v = &mut *(lp.0 as *mut Vec<RECT>);
        v.push(*r);
        windows::core::BOOL(1)
    }
    let mut v: Vec<RECT> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(None, None, Some(cb), LPARAM(&mut v as *mut _ as isize));
    }
    if v.is_empty() {
        v.push(RECT { left: 0, top: 0, right: 1280, bottom: 800 });
    }
    v
}

/// Show (or refresh) the shield on every monitor.
pub fn show(info: ShieldInfo) {
    let need_create = SHIELD.with(|s| {
        let mut b = s.borrow_mut();
        let st = b.as_mut().expect("shield init");
        if st.info != info {
            st.info = info.clone();
        }
        st.windows.is_empty()
    });
    if need_create {
        let mut created = Vec::new();
        for r in monitors() {
            let hwnd = unsafe {
                CreateWindowExW(
                    WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
                    CLASS,
                    w!("Plover Shield"),
                    WS_POPUP,
                    r.left,
                    r.top,
                    r.right - r.left,
                    r.bottom - r.top,
                    None,
                    None,
                    Some(hinstance()),
                    None,
                )
            };
            if let Ok(h) = hwnd {
                created.push(h.0 as isize);
            }
        }
        SHIELD.with(|s| {
            let mut b = s.borrow_mut();
            let st = b.as_mut().unwrap();
            st.windows = created.clone();
            st.confirming = false;
            st.hover = None;
            st.born = Instant::now();
        });
        for (i, h) in created.iter().enumerate() {
            let hwnd = HWND(*h as *mut _);
            unsafe {
                let _ = ShowWindow(hwnd, SW_SHOW);
                let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW);
                SetTimer(Some(hwnd), TIMER_TICK, 1000, None);
                if i == 0 {
                    let _ = SetForegroundWindow(hwnd);
                    let _ = SetFocus(Some(hwnd));
                }
            }
        }
    } else {
        raise();
    }
}

/// Keep the shield above anything that grabbed topmost meanwhile.
pub fn raise() {
    for h in window_handles() {
        unsafe {
            let hwnd = HWND(h as *mut _);
            let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            let _ = InvalidateRect(Some(hwnd), None, false);
        }
    }
}

pub fn hide() {
    let wins = SHIELD.with(|s| {
        let mut b = s.borrow_mut();
        match b.as_mut() {
            Some(st) => {
                st.confirming = false;
                std::mem::take(&mut st.windows)
            }
            None => Vec::new(),
        }
    });
    for h in wins {
        unsafe {
            let _ = DestroyWindow(HWND(h as *mut _));
        }
    }
}

fn controller() -> isize {
    SHIELD.with(|s| s.borrow().as_ref().map(|st| st.controller).unwrap_or(0))
}

fn click(btn: Btn) {
    match btn {
        Btn::BackToWork => post_cmd(controller(), CMD_BACK_TO_WORK),
        Btn::EndEarly => set_confirming(true),
        Btn::KeepGoing => set_confirming(false),
        Btn::ConfirmEnd => post_cmd(controller(), CMD_END_FOCUS),
    }
}

fn set_confirming(v: bool) {
    SHIELD.with(|s| {
        if let Some(st) = s.borrow_mut().as_mut() {
            st.confirming = v;
        }
    });
    raise();
}

fn hit(hwnd: isize, x: i32, y: i32) -> Option<Btn> {
    SHIELD.with(|s| {
        s.borrow().as_ref().and_then(|st| {
            st.buttons
                .iter()
                .find(|(h, _, r)| *h == hwnd && x >= r.left && x < r.right && y >= r.top && y < r.bottom)
                .map(|(_, b, _)| *b)
        })
    })
}

unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_PAINT => {
            paint(hwnd);
            LRESULT(0)
        }
        WM_ERASEBKGND => LRESULT(1),
        WM_TIMER => {
            let _ = InvalidateRect(Some(hwnd), None, false);
            LRESULT(0)
        }
        WM_SETCURSOR => {
            let mut pt = Default::default();
            let _ = windows::Win32::UI::WindowsAndMessaging::GetCursorPos(&mut pt);
            let _ = windows::Win32::Graphics::Gdi::ScreenToClient(hwnd, &mut pt);
            let cur = if hit(hwnd.0 as isize, pt.x, pt.y).is_some() { IDC_HAND } else { IDC_ARROW };
            SetCursor(LoadCursorW(None, cur).ok());
            LRESULT(1)
        }
        WM_MOUSEMOVE => {
            let b = hit(hwnd.0 as isize, loword(lp.0), hiword(lp.0));
            let changed = SHIELD.with(|s| {
                let mut g = s.borrow_mut();
                let st = g.as_mut().unwrap();
                let c = st.hover != b;
                st.hover = b;
                c
            });
            if changed {
                let _ = InvalidateRect(Some(hwnd), None, false);
            }
            LRESULT(0)
        }
        WM_LBUTTONUP => {
            // Ignore clicks in the first 400 ms so a click meant for the
            // blocked app doesn't land on a button.
            let armed = SHIELD.with(|s| s.borrow().as_ref().is_some_and(|st| st.born.elapsed().as_millis() > 400));
            if armed {
                if let Some(b) = hit(hwnd.0 as isize, loword(lp.0), hiword(lp.0)) {
                    click(b);
                }
            }
            LRESULT(0)
        }
        WM_KEYDOWN => {
            if wp.0 as u16 == VK_ESCAPE.0 {
                let confirming = SHIELD.with(|s| s.borrow().as_ref().is_some_and(|st| st.confirming));
                click(if confirming { Btn::KeepGoing } else { Btn::BackToWork });
            }
            LRESULT(0)
        }
        WM_CLOSE => LRESULT(0), // Alt+F4 must not dismiss the shield
        _ => DefWindowProcW(hwnd, msg, wp, lp),
    }
}

fn paint(hwnd: HWND) {
    unsafe {
        let mut ps = PAINTSTRUCT::default();
        let hdc = BeginPaint(hwnd, &mut ps);
        let mut rc = RECT::default();
        let _ = GetClientRect(hwnd, &mut rc);
        let (w, h) = (rc.right - rc.left, rc.bottom - rc.top);
        let mem = CreateCompatibleDC(Some(hdc));
        let bmp = CreateCompatibleBitmap(hdc, w, h);
        let old = SelectObject(mem, bmp.into());
        {
            let c = Canvas::from_hdc(mem);
            let buttons = draw(&c, hwnd, w as f32, h as f32);
            SHIELD.with(|s| {
                if let Some(st) = s.borrow_mut().as_mut() {
                    st.buttons.retain(|(hh, _, _)| *hh != hwnd.0 as isize);
                    st.buttons.extend(buttons.into_iter().map(|(b, r)| (hwnd.0 as isize, b, r)));
                }
            });
        }
        let _ = BitBlt(hdc, 0, 0, w, h, Some(mem), 0, 0, SRCCOPY);
        SelectObject(mem, old);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(mem);
        let _ = EndPaint(hwnd, &ps);
    }
}

fn draw(c: &Canvas, hwnd: HWND, w: f32, h: f32) -> Vec<(Btn, RECT)> {
    let (info, confirming, hover, t) = SHIELD.with(|s| {
        let b = s.borrow();
        let st = b.as_ref().unwrap();
        (st.info.clone(), st.confirming, st.hover, st.born.elapsed().as_secs_f32())
    });
    render(c, dpi_scale(hwnd), w, h, &info, confirming, hover, t)
}

/// Paint the shield (also used by `--render-preview`).
#[allow(clippy::too_many_arguments)]
fn render(c: &Canvas, k: f32, w: f32, h: f32, info: &ShieldInfo, confirming: bool, hover: Option<Btn>, t: f32) -> Vec<(Btn, RECT)> {
    c.clear(CREAM);

    let card_w = (460.0 * k).min(w - 32.0 * k);
    let buddy_h = 190.0 * k;
    let pad = 28.0 * k;
    let btn_h = 48.0 * k;
    let gap = 12.0 * k;
    let card_h = pad * 2.0 + 40.0 * k + 26.0 * k + 26.0 * k + 30.0 * k + gap + btn_h * 2.0 + gap + if confirming { 28.0 * k } else { 0.0 };
    let total = buddy_h + 8.0 * k + card_h;
    let top = ((h - total) / 2.0).max(16.0 * k);
    let cx = w / 2.0;

    buddy::draw(c, BuddyState::Nudging, cx - buddy_h * (buddy::VIEW_W / buddy::VIEW_H) / 2.0, top, buddy_h, t);

    let card_x = cx - card_w / 2.0;
    let card_y = top + buddy_h + 8.0 * k;
    c.fill_round_rect(card_x, card_y, card_w, card_h, 18.0 * k, BELLY);
    c.stroke_round_rect(card_x, card_y, card_w, card_h, 18.0 * k, SAND, 1.5 * k);

    let ix = card_x + pad;
    let iw = card_w - pad * 2.0;
    let mut y = card_y + pad;
    c.text("Blocked while focus mode is on", ix, y, iw, 40.0 * k, 24.0 * k, true, FOREST, 1);
    y += 40.0 * k;
    c.text(&info.reason, ix, y, iw, 26.0 * k, 14.0 * k, false, SAGE, 1);
    y += 26.0 * k;
    let task_line = match (&info.task, &info.step) {
        (Some(t), Some(s)) => format!("You were on: {t} · {s}"),
        (Some(t), None) => format!("You were on: {t}"),
        _ => "Plover is keeping this one closed for now.".to_string(),
    };
    c.text(&task_line, ix, y, iw, 26.0 * k, 15.0 * k, false, FOREST, 1);
    y += 26.0 * k;
    let countdown = match info.ends_at {
        Some(end) => format!("Focus ends in {}", format_mmss(end.saturating_sub(crate::state::now_ms()))),
        None => "Focus is on".into(),
    };
    c.text(&countdown, ix, y, iw, 30.0 * k, 17.0 * k, true, SAGE, 1);
    y += 30.0 * k + gap;

    let mut out = Vec::new();
    let mut button = |c: &Canvas, y: f32, label: &str, b: Btn, primary: bool, danger: bool| {
        let hov = hover == Some(b);
        let (fill, text, border) = if primary {
            (if hov { 0xFF557562 } else { SAGE }, CREAM, SAGE)
        } else if danger {
            (if hov { with_alpha(DANGER, 0.12) } else { 0x00000000 }, DANGER, DANGER)
        } else {
            (if hov { with_alpha(SAND, 0.45) } else { 0x00000000 }, FOREST, SAND)
        };
        c.fill_round_rect(ix, y, iw, btn_h, 10.0 * k, fill);
        c.stroke_round_rect(ix, y, iw, btn_h, 10.0 * k, border, 1.5 * k);
        c.text(label, ix, y, iw, btn_h, 15.0 * k, true, text, 1);
        out.push((b, RECT { left: ix as i32, top: y as i32, right: (ix + iw) as i32, bottom: (y + btn_h) as i32 }));
    };
    if confirming {
        c.text("This stops your block and unblocks everything on all your devices.", ix, y, iw, 28.0 * k, 13.0 * k, false, FOREST, 1);
        y += 28.0 * k;
        button(c, y, "End focus", Btn::ConfirmEnd, false, true);
        y += btn_h + gap;
        button(c, y, "Keep going", Btn::KeepGoing, false, false);
    } else {
        button(c, y, "Back to work", Btn::BackToWork, true, false);
        y += btn_h + gap;
        button(c, y, "End focus early", Btn::EndEarly, false, false);
    }
    out
}

/// Offscreen render for previews/tests: `confirming` shows the 2-step end state.
pub fn render_preview(c: &Canvas, k: f32, w: f32, h: f32, info: &ShieldInfo, confirming: bool, hover_primary: bool) {
    let hover = hover_primary.then_some(if confirming { Btn::ConfirmEnd } else { Btn::BackToWork });
    render(c, k, w, h, info, confirming, hover, 0.35);
}
