//! System tray icon + menu. The icon is the buddy rendered at 32 px.

use crate::buddy::{self, BuddyState};
use crate::gfx::{Bitmap, Canvas};
use crate::win::*;
use windows::core::PCWSTR;
use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;

pub struct Tray {
    hwnd: HWND,
    icon: HICON,
    added: bool,
}

#[derive(Debug, Clone)]
pub struct MenuModel {
    pub status: String,
    pub focus_active: bool,
    pub mode_all: bool,
    /// Universal Clipboard on.
    pub clipboard_sync: bool,
    /// "Copy Last Remote Clip" label detail (sender), if there is a clip.
    pub last_clip_from: Option<String>,
    /// "Open Last Handoff Link" label detail (title/host), if any.
    pub last_handoff: Option<String>,
}

fn icon_for(state: BuddyState) -> HICON {
    let bmp = Bitmap::new(32, 32);
    {
        let c = Canvas::from_bitmap(&bmp);
        c.clear(0);
        let h = 32.0;
        buddy::draw(&c, state, (32.0 - h * buddy::VIEW_W / buddy::VIEW_H) / 2.0, 0.0, h, 0.0);
    }
    bmp.to_hicon().unwrap_or_else(|| unsafe { LoadIconW(None, IDI_APPLICATION).unwrap_or_default() })
}

fn copy_tip(dst: &mut [u16], s: &str) {
    let w: Vec<u16> = s.encode_utf16().take(dst.len() - 1).collect();
    dst[..w.len()].copy_from_slice(&w);
    dst[w.len()] = 0;
}

impl Tray {
    pub fn new(controller: isize) -> Self {
        let mut t = Self { hwnd: HWND(controller as *mut _), icon: icon_for(BuddyState::Idle), added: false };
        t.add("Plover");
        t
    }

    fn data(&self, tip: &str) -> NOTIFYICONDATAW {
        let mut nid = NOTIFYICONDATAW {
            cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32,
            hWnd: self.hwnd,
            uID: 1,
            uFlags: NIF_ICON | NIF_MESSAGE | NIF_TIP,
            uCallbackMessage: WM_APP_TRAY,
            hIcon: self.icon,
            ..Default::default()
        };
        copy_tip(&mut nid.szTip, tip);
        nid
    }

    /// (Re)add the icon; also called after Explorer restarts (TaskbarCreated).
    pub fn add(&mut self, tip: &str) {
        let nid = self.data(tip);
        self.added = unsafe { Shell_NotifyIconW(NIM_ADD, &nid).as_bool() };
    }

    pub fn update(&mut self, tip: &str, state: BuddyState) {
        let icon = icon_for(state);
        let old = std::mem::replace(&mut self.icon, icon);
        let nid = self.data(tip);
        unsafe {
            if !Shell_NotifyIconW(NIM_MODIFY, &nid).as_bool() {
                self.added = Shell_NotifyIconW(NIM_ADD, &nid).as_bool();
            }
            let _ = DestroyIcon(old);
        }
    }

    pub fn remove(&mut self) {
        if self.added {
            let nid = self.data("");
            unsafe {
                let _ = Shell_NotifyIconW(NIM_DELETE, &nid);
            }
            self.added = false;
        }
    }

    /// Windows notification balloon (`NIF_INFO`).
    pub fn balloon(&mut self, title: &str, body: &str) {
        let mut nid = self.data("Plover");
        nid.uFlags = NIF_INFO;
        nid.dwInfoFlags = NIIF_INFO;
        copy_tip(&mut nid.szInfoTitle, title);
        copy_tip(&mut nid.szInfo, body);
        unsafe {
            let _ = Shell_NotifyIconW(NIM_MODIFY, &nid);
        }
    }

    pub fn is_added(&self) -> bool {
        self.added
    }
}

impl Drop for Tray {
    fn drop(&mut self) {
        self.remove();
        unsafe {
            let _ = DestroyIcon(self.icon);
        }
    }
}

/// Show the menu at the cursor and return the chosen command (0 = none).
/// Must be called with no RefCell borrows held: it runs a modal loop.
pub fn show_menu(owner: isize, m: &MenuModel) -> usize {
    unsafe {
        let Ok(menu) = CreatePopupMenu() else { return 0 };
        let add = |flags: MENU_ITEM_FLAGS, id: usize, text: &str| {
            let w = wide(text);
            let _ = AppendMenuW(menu, flags, id, PCWSTR(w.as_ptr()));
        };
        add(MF_STRING | MF_GRAYED, 0, &m.status);
        add(MF_SEPARATOR, 0, "");
        if m.focus_active {
            add(MF_STRING, CMD_END_FOCUS, "End focus (all devices)");
            add(
                MF_STRING,
                CMD_TOGGLE_MODE,
                if m.mode_all { "Switch to blocklist only" } else { "Switch to block ALL apps" },
            );
        } else {
            add(MF_STRING, CMD_START_ALL, "Start focus — Block all apps (25 min)");
            add(MF_STRING, CMD_START_BLOCKLIST, "Start focus — Blocklist only (25 min)");
        }
        add(MF_SEPARATOR, 0, "");
        let grey = |on: bool| if on { MF_STRING } else { MF_STRING | MF_GRAYED };
        match &m.last_clip_from {
            Some(from) => add(MF_STRING, CMD_COPY_LAST_CLIP, &format!("Copy Last Remote Clip (from {from})")),
            None => add(grey(false), CMD_COPY_LAST_CLIP, "Copy Last Remote Clip"),
        }
        match &m.last_handoff {
            Some(what) => add(MF_STRING, CMD_OPEN_HANDOFF, &format!("Open Last Handoff Link ({what})")),
            None => add(grey(false), CMD_OPEN_HANDOFF, "Open Last Handoff Link"),
        }
        add(MF_STRING, CMD_OPEN_DROPS, "Open Plover Drop Folder");
        add(
            if m.clipboard_sync { MF_STRING | MF_CHECKED } else { MF_STRING },
            CMD_TOGGLE_CLIPBOARD,
            "Toggle Universal Clipboard",
        );
        add(MF_SEPARATOR, 0, "");
        add(MF_STRING, CMD_OPEN_HUB, "Open Hub dashboard");
        add(MF_SEPARATOR, 0, "");
        add(MF_STRING, CMD_QUIT, "Quit Plover");
        let mut pt = POINT::default();
        let _ = GetCursorPos(&mut pt);
        let hwnd = HWND(owner as *mut _);
        let _ = SetForegroundWindow(hwnd);
        let cmd = TrackPopupMenu(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON | TPM_BOTTOMALIGN, pt.x, pt.y, Some(0), hwnd, None);
        let _ = DestroyMenu(menu);
        cmd.0 as usize
    }
}
