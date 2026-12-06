//! Optional process freeze (`--suspend-blocked`) via `NtSuspendProcess` /
//! `NtResumeProcess`.
//!
//! Safety net, in layers:
//! 1. `SuspendGuard` resumes everything it suspended on `resume_all()` and Drop.
//! 2. Every suspended PID is also in a process-wide registry that the Ctrl-C
//!    handler and panic hook drain (`emergency_resume_all`).
//! 3. PIDs are journaled to `%LOCALAPPDATA%\Plover\suspended.json` so a hard
//!    kill can be undone by the next start or by `plover-windows --unblock`.
//!
//! Each PID is suspended at most once (NT suspend counts are cumulative).

use std::collections::BTreeSet;
use std::io;
use std::path::PathBuf;
use std::sync::Mutex;
use windows::core::{s, w};
use windows::Win32::Foundation::{CloseHandle, HANDLE, NTSTATUS};
use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows::Win32::System::Threading::{OpenProcess, PROCESS_SUSPEND_RESUME};

type NtProcFn = unsafe extern "system" fn(HANDLE) -> NTSTATUS;

struct NtFns {
    suspend: NtProcFn,
    resume: NtProcFn,
}

fn nt() -> io::Result<NtFns> {
    unsafe {
        let ntdll = GetModuleHandleW(w!("ntdll.dll")).map_err(io::Error::other)?;
        let s = GetProcAddress(ntdll, s!("NtSuspendProcess"))
            .ok_or_else(|| io::Error::other("NtSuspendProcess not found"))?;
        let r = GetProcAddress(ntdll, s!("NtResumeProcess"))
            .ok_or_else(|| io::Error::other("NtResumeProcess not found"))?;
        Ok(NtFns { suspend: std::mem::transmute::<unsafe extern "system" fn() -> isize, NtProcFn>(s), resume: std::mem::transmute::<unsafe extern "system" fn() -> isize, NtProcFn>(r) })
    }
}

fn with_process(pid: u32, f: impl FnOnce(HANDLE) -> NTSTATUS) -> io::Result<()> {
    unsafe {
        let h = OpenProcess(PROCESS_SUSPEND_RESUME, false, pid).map_err(io::Error::other)?;
        let st = f(h);
        let _ = CloseHandle(h);
        if st.0 < 0 {
            return Err(io::Error::other(format!("NTSTATUS 0x{:08X}", st.0 as u32)));
        }
    }
    Ok(())
}

pub fn suspend_process(pid: u32) -> io::Result<()> {
    let f = nt()?;
    with_process(pid, |h| unsafe { (f.suspend)(h) })
}

pub fn resume_process(pid: u32) -> io::Result<()> {
    let f = nt()?;
    with_process(pid, |h| unsafe { (f.resume)(h) })
}

static REGISTRY: Mutex<BTreeSet<u32>> = Mutex::new(BTreeSet::new());

pub fn journal_path() -> PathBuf {
    if let Ok(p) = std::env::var("PLOVER_SUSPEND_JOURNAL") {
        if !p.is_empty() {
            return PathBuf::from(p);
        }
    }
    let base = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| std::env::temp_dir().to_string_lossy().into());
    PathBuf::from(base).join("Plover").join("suspended.json")
}

fn write_journal(pids: &BTreeSet<u32>) {
    let path = journal_path();
    if pids.is_empty() {
        let _ = std::fs::remove_file(&path);
        return;
    }
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let _ = std::fs::write(&path, serde_json::to_vec(pids).unwrap_or_default());
}

/// Resume every PID suspended by this process. Safe to call repeatedly and
/// from a console-control or panic handler.
pub fn emergency_resume_all() -> usize {
    let pids: Vec<u32> = match REGISTRY.lock() {
        Ok(mut g) => std::mem::take(&mut *g).into_iter().collect(),
        Err(p) => std::mem::take(&mut *p.into_inner()).into_iter().collect(),
    };
    for pid in &pids {
        let _ = resume_process(*pid);
    }
    write_journal(&BTreeSet::new());
    pids.len()
}

/// Resume PIDs left behind by a previous run that was hard-killed.
pub fn recover_journal() -> usize {
    let path = journal_path();
    let Ok(bytes) = std::fs::read(&path) else { return 0 };
    let pids: Vec<u32> = serde_json::from_slice(&bytes).unwrap_or_default();
    let mut n = 0;
    for pid in pids {
        if resume_process(pid).is_ok() {
            n += 1;
        }
    }
    let _ = std::fs::remove_file(&path);
    n
}

/// RAII owner of suspended processes.
pub struct SuspendGuard {
    pids: BTreeSet<u32>,
}

impl Default for SuspendGuard {
    fn default() -> Self {
        Self::new()
    }
}

impl SuspendGuard {
    pub fn new() -> Self {
        Self { pids: BTreeSet::new() }
    }

    pub fn suspend(&mut self, pid: u32) -> io::Result<()> {
        if pid == std::process::id() || pid <= 4 {
            return Err(io::Error::other("refusing to suspend self/system"));
        }
        if self.pids.contains(&pid) {
            return Ok(());
        }
        // Register before suspending so a crash in between still resumes it.
        {
            let mut reg = REGISTRY.lock().unwrap_or_else(|p| p.into_inner());
            reg.insert(pid);
            write_journal(&reg);
        }
        match suspend_process(pid) {
            Ok(()) => {
                self.pids.insert(pid);
                Ok(())
            }
            Err(e) => {
                let mut reg = REGISTRY.lock().unwrap_or_else(|p| p.into_inner());
                reg.remove(&pid);
                write_journal(&reg);
                Err(e)
            }
        }
    }

    pub fn resume(&mut self, pid: u32) -> io::Result<()> {
        if !self.pids.remove(&pid) {
            return Ok(());
        }
        let r = resume_process(pid);
        let mut reg = REGISTRY.lock().unwrap_or_else(|p| p.into_inner());
        reg.remove(&pid);
        write_journal(&reg);
        r
    }

    pub fn is_suspended(&self, pid: u32) -> bool {
        self.pids.contains(&pid)
    }

    pub fn count(&self) -> usize {
        self.pids.len()
    }

    pub fn pids(&self) -> Vec<u32> {
        self.pids.iter().copied().collect()
    }

    pub fn resume_all(&mut self) {
        for pid in std::mem::take(&mut self.pids) {
            let _ = resume_process(pid);
            let mut reg = REGISTRY.lock().unwrap_or_else(|p| p.into_inner());
            reg.remove(&pid);
            write_journal(&reg);
        }
    }
}

impl Drop for SuspendGuard {
    fn drop(&mut self) {
        self.resume_all();
    }
}
