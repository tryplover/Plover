//! Small Win32 helpers shared by the windows.

use windows::core::PCWSTR;
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const WM_APP_SYNC: u32 = WM_APP + 1;
pub const WM_APP_TRAY: u32 = WM_APP + 2;
pub const WM_APP_CMD: u32 = WM_APP + 3;
/// Continuity work queued for the UI thread (clipboard writes, balloons, URLs).
pub const WM_APP_CONTINUITY: u32 = WM_APP + 4;

// Commands posted to the controller window (wParam of WM_APP_CMD).
pub const CMD_START_ALL: usize = 100;
pub const CMD_START_BLOCKLIST: usize = 101;
pub const CMD_TOGGLE_MODE: usize = 102;
pub const CMD_END_FOCUS: usize = 103;
pub const CMD_OPEN_HUB: usize = 104;
pub const CMD_QUIT: usize = 105;
pub const CMD_BACK_TO_WORK: usize = 106;
pub const CMD_BUDDY_MENU: usize = 107;
pub const CMD_TOGGLE_FOCUS: usize = 108;
pub const CMD_COPY_LAST_CLIP: usize = 109;
pub const CMD_OPEN_DROPS: usize = 110;
pub const CMD_OPEN_HANDOFF: usize = 111;
pub const CMD_TOGGLE_CLIPBOARD: usize = 112;
/// Files were dropped on the buddy; paths are in `buddy_window::take_dropped`.
pub const CMD_SEND_DROPPED: usize = 113;

pub fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

pub fn hinstance() -> HINSTANCE {
    unsafe { GetModuleHandleW(None).map(|m| m.into()).unwrap_or_default() }
}

pub fn register_class(name: &[u16], proc_: WNDPROC) {
    unsafe {
        let wc = WNDCLASSW {
            style: CS_HREDRAW | CS_VREDRAW | CS_DBLCLKS,
            lpfnWndProc: proc_,
            hInstance: hinstance(),
            hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(),
            lpszClassName: PCWSTR(name.as_ptr()),
            ..Default::default()
        };
        RegisterClassW(&wc);
    }
}

pub fn post_cmd(controller: isize, cmd: usize) {
    unsafe {
        let _ = PostMessageW(Some(HWND(controller as *mut _)), WM_APP_CMD, WPARAM(cmd), LPARAM(0));
    }
}

pub fn dpi_scale(hwnd: HWND) -> f32 {
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    if dpi == 0 {
        1.0
    } else {
        dpi as f32 / 96.0
    }
}

pub fn loword(l: isize) -> i32 {
    (l & 0xFFFF) as i16 as i32
}
pub fn hiword(l: isize) -> i32 {
    ((l >> 16) & 0xFFFF) as i16 as i32
}
