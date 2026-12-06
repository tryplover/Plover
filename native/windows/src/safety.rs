//! Crash safety: whatever happens (Ctrl-C, console close, logoff, panic),
//! suspended processes are resumed and the hosts block is removed.

use std::sync::atomic::{AtomicBool, Ordering};
use windows::core::BOOL;
use windows::Win32::System::Console::SetConsoleCtrlHandler;

static CLEANED: AtomicBool = AtomicBool::new(false);

/// Resume everything and clear the hosts block. Idempotent per call site.
pub fn emergency_cleanup(reason: &str) {
    let resumed = crate::suspend::emergency_resume_all();
    crate::hosts::emergency_clear_all();
    if !CLEANED.swap(true, Ordering::SeqCst) {
        eprintln!("[plover] cleanup ({reason}): resumed {resumed} process(es), hosts block removed");
    }
}

unsafe extern "system" fn ctrl_handler(ctrl: u32) -> BOOL {
    // CTRL_C, CTRL_BREAK, CLOSE, LOGOFF, SHUTDOWN
    emergency_cleanup(match ctrl {
        0 => "Ctrl-C",
        1 => "Ctrl-Break",
        2 => "console closed",
        5 => "logoff",
        6 => "shutdown",
        _ => "console event",
    });
    std::process::exit(130);
}

pub fn install() {
    unsafe {
        let _ = SetConsoleCtrlHandler(Some(ctrl_handler), true);
    }
    let prev = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        emergency_cleanup("panic");
        prev(info);
    }));
}
