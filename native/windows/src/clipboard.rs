//! Universal Clipboard: Windows <-> Mac/iPad/iPhone text and links.
//!
//! * [`ClipSync`] is the pure decision logic (no Win32), unit-tested:
//!   which remote clips to write locally and which local copies to push.
//! * The Win32 half reads/writes `CF_UNICODETEXT` and registers
//!   `AddClipboardFormatListener` on the controller window
//!   (`WM_CLIPBOARDUPDATE`), with a sequence-number poll as fallback.
//!
//! Loop suppression: the SHA-256 of the last text that crossed the wire in
//! either direction is remembered. Writing a remote clip into the Windows
//! clipboard fires `WM_CLIPBOARDUPDATE`; that read hashes equal and is not
//! pushed back. Clips whose `sourceDeviceId` is ours are never applied.

use crate::hash::sha256_hex;
use crate::protocol::{ClipKind, ClipboardItem};
use std::collections::VecDeque;
use windows::core::w;
use windows::Win32::Foundation::{GlobalFree, HANDLE, HGLOBAL, HWND};
use windows::Win32::System::DataExchange::*;
use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
use windows::Win32::System::Ole::CF_UNICODETEXT;

/// Bigger copies (log dumps, whole files) are not synced.
pub const MAX_CLIP_BYTES: usize = 256 * 1024;
const REMEMBERED_IDS: usize = 64;

/// Hash used for echo suppression (line endings normalised, since some
/// apps rewrite `\n` as `\r\n` on paste).
pub fn clip_hash(text: &str) -> String {
    sha256_hex(text.replace("\r\n", "\n").as_bytes())
}

/// Text worth syncing: non-blank and not oversized.
pub fn syncable(text: &str) -> bool {
    !text.trim().is_empty() && text.len() <= MAX_CLIP_BYTES
}

/// The text a remote clip should paste as.
pub fn clip_text(clip: &ClipboardItem) -> &str {
    if clip.text.is_empty() {
        clip.url.as_deref().unwrap_or("")
    } else {
        &clip.text
    }
}

#[derive(Debug)]
pub struct ClipSync {
    device_id: String,
    last_synced_hash: Option<String>,
    seen_ids: VecDeque<String>,
    newest_applied_at: u64,
    last_remote: Option<ClipboardItem>,
}

impl ClipSync {
    pub fn new(device_id: &str) -> Self {
        Self {
            device_id: device_id.to_string(),
            last_synced_hash: None,
            seen_ids: VecDeque::new(),
            newest_applied_at: 0,
            last_remote: None,
        }
    }

    pub fn last_synced_hash(&self) -> Option<&str> {
        self.last_synced_hash.as_deref()
    }

    /// Latest clip copied on another device (for "Copy Last Remote Clip").
    pub fn last_remote(&self) -> Option<&ClipboardItem> {
        self.last_remote.as_ref()
    }

    fn remember(&mut self, id: &str) -> bool {
        if id.is_empty() {
            return true;
        }
        if self.seen_ids.iter().any(|x| x == id) {
            return false;
        }
        self.seen_ids.push_back(id.to_string());
        if self.seen_ids.len() > REMEMBERED_IDS {
            self.seen_ids.pop_front();
        }
        true
    }

    /// Records a remote clip as the latest one without applying it.
    pub fn note_remote(&mut self, clip: &ClipboardItem) {
        if clip.source_device_id != self.device_id
            && clip.kind != ClipKind::Unknown
            && syncable(clip_text(clip))
            && self.last_remote.as_ref().is_none_or(|l| clip.created_at >= l.created_at)
        {
            self.last_remote = Some(clip.clone());
        }
    }

    /// A clip arrived from the hub. Returns the text to put on the Windows
    /// clipboard, or `None` if it's ours, a duplicate, stale, or unusable.
    pub fn on_remote(&mut self, clip: &ClipboardItem) -> Option<String> {
        if clip.source_device_id == self.device_id || clip.kind == ClipKind::Unknown {
            return None;
        }
        let text = clip_text(clip);
        if !syncable(text) {
            return None;
        }
        if !self.remember(&clip.id) || clip.created_at < self.newest_applied_at {
            return None;
        }
        self.note_remote(clip);
        self.newest_applied_at = clip.created_at;
        let h = clip_hash(text);
        if self.last_synced_hash.as_deref() == Some(h.as_str()) {
            return None; // already on this clipboard
        }
        self.last_synced_hash = Some(h);
        Some(text.to_string())
    }

    /// The Windows clipboard changed. Returns the text to push to the hub,
    /// or `None` if it's the echo of a remote clip / unchanged / unusable.
    pub fn on_local(&mut self, text: &str) -> Option<String> {
        if !syncable(text) {
            return None;
        }
        let h = clip_hash(text);
        if self.last_synced_hash.as_deref() == Some(h.as_str()) {
            return None;
        }
        self.last_synced_hash = Some(h);
        Some(text.to_string())
    }

    /// We're about to write `text` locally on purpose (tray "Copy Last
    /// Remote Clip"); mark it synced so it isn't pushed back.
    pub fn mark_synced(&mut self, text: &str) {
        self.last_synced_hash = Some(clip_hash(text));
    }
}

// ---------------------------------------------------------------- Win32 ----

fn open(owner: Option<HWND>) -> bool {
    // Another app may hold the clipboard for a moment; retry briefly.
    for _ in 0..10 {
        if unsafe { OpenClipboard(owner) }.is_ok() {
            return true;
        }
        std::thread::sleep(std::time::Duration::from_millis(15));
    }
    false
}

/// Password managers mark secrets with this format; never sync them.
pub fn is_excluded() -> bool {
    unsafe {
        let fmt = RegisterClipboardFormatW(w!("ExcludeClipboardContentFromMonitorProcessing"));
        fmt != 0 && IsClipboardFormatAvailable(fmt).is_ok()
    }
}

/// Current clipboard text (`CF_UNICODETEXT`), if any.
pub fn read_text(owner: Option<HWND>) -> Option<String> {
    unsafe {
        if IsClipboardFormatAvailable(CF_UNICODETEXT.0 as u32).is_err() || !open(owner) {
            return None;
        }
        let out = (|| {
            let h = GetClipboardData(CF_UNICODETEXT.0 as u32).ok()?;
            let g = HGLOBAL(h.0);
            let p = GlobalLock(g) as *const u16;
            if p.is_null() {
                return None;
            }
            let mut len = 0usize;
            // Bounded scan: oversized clips are dropped anyway.
            while len <= MAX_CLIP_BYTES && *p.add(len) != 0 {
                len += 1;
            }
            let s = String::from_utf16_lossy(std::slice::from_raw_parts(p, len));
            let _ = GlobalUnlock(g);
            Some(s)
        })();
        let _ = CloseClipboard();
        out
    }
}

/// Replaces the clipboard with `text`. `owner` must be a window we own,
/// otherwise `SetClipboardData` fails after `EmptyClipboard`.
pub fn write_text(owner: HWND, text: &str) -> bool {
    let wide: Vec<u16> = text.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        let Ok(g) = GlobalAlloc(GMEM_MOVEABLE, wide.len() * 2) else { return false };
        let p = GlobalLock(g) as *mut u16;
        if p.is_null() {
            let _ = GlobalFree(Some(g));
            return false;
        }
        std::ptr::copy_nonoverlapping(wide.as_ptr(), p, wide.len());
        let _ = GlobalUnlock(g);
        if !open(Some(owner)) {
            let _ = GlobalFree(Some(g));
            return false;
        }
        let ok = EmptyClipboard().is_ok() && SetClipboardData(CF_UNICODETEXT.0 as u32, Some(HANDLE(g.0))).is_ok();
        if !ok {
            // Ownership only transfers on success.
            let _ = GlobalFree(Some(g));
        }
        let _ = CloseClipboard();
        ok
    }
}

/// Subscribes `hwnd` to `WM_CLIPBOARDUPDATE`.
pub fn add_listener(hwnd: HWND) -> bool {
    unsafe { AddClipboardFormatListener(hwnd).is_ok() }
}

pub fn remove_listener(hwnd: HWND) {
    unsafe {
        let _ = RemoveClipboardFormatListener(hwnd);
    }
}

/// Changes on every clipboard update; used by the poll fallback.
pub fn sequence_number() -> u32 {
    unsafe { GetClipboardSequenceNumber() }
}
