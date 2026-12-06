//! Managed hosts-file block.
//!
//! Owns only the lines between `# BEGIN PLOVER FOCUS` and `# END PLOVER FOCUS`;
//! everything else is preserved byte-for-byte (line endings included). Writes
//! go to a temp file in the same directory and are renamed over the original
//! (atomic on NTFS). A one-time backup of the pre-Plover file is kept next to
//! it. Without admin rights the write fails and we report `SkippedNotElevated`.

use crate::state::normalize_domain;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

pub const BEGIN_MARKER: &str = "# BEGIN PLOVER FOCUS";
pub const END_MARKER: &str = "# END PLOVER FOCUS";

pub fn system_hosts_path() -> PathBuf {
    let root = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
    PathBuf::from(root).join(r"System32\drivers\etc\hosts")
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum HostsOutcome {
    Applied(usize),
    Cleared,
    Unchanged,
    SkippedNotElevated,
    Failed(String),
}

#[derive(Debug, Clone)]
pub struct HostsManager {
    pub path: PathBuf,
    pub flush_dns: bool,
}

static EMERGENCY_PATHS: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

/// Remove the Plover block from every hosts file this process touched.
/// Called from the Ctrl-C handler, panic hook, and `--unblock`.
pub fn emergency_clear_all() {
    let paths = EMERGENCY_PATHS.lock().map(|p| p.clone()).unwrap_or_default();
    for p in paths {
        let _ = HostsManager { path: p, flush_dns: true }.clear();
    }
}

impl HostsManager {
    pub fn new(path: impl Into<PathBuf>, flush_dns: bool) -> Self {
        let path = path.into();
        if let Ok(mut v) = EMERGENCY_PATHS.lock() {
            if !v.contains(&path) {
                v.push(path.clone());
            }
        }
        Self { path, flush_dns }
    }

    pub fn system() -> Self {
        Self::new(system_hosts_path(), true)
    }

    pub fn backup_path(&self) -> PathBuf {
        let mut name = self.path.file_name().unwrap_or_default().to_os_string();
        name.push(".plover-backup");
        self.path.with_file_name(name)
    }

    fn read(&self) -> io::Result<String> {
        match fs::read(&self.path) {
            Ok(b) => Ok(String::from_utf8_lossy(&b).into_owned()),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(String::new()),
            Err(e) => Err(e),
        }
    }

    /// Domains currently in the managed block (for status / tests).
    pub fn managed_domains(&self) -> Vec<String> {
        let text = self.read().unwrap_or_default();
        let mut inside = false;
        let mut out = Vec::new();
        for line in text.lines() {
            let t = line.trim();
            if t == BEGIN_MARKER {
                inside = true;
            } else if t == END_MARKER {
                inside = false;
            } else if inside && !t.starts_with('#') {
                if let Some(d) = t.split_whitespace().nth(1) {
                    if !d.starts_with("www.") {
                        out.push(d.to_string());
                    }
                }
            }
        }
        out
    }

    pub fn has_block(&self) -> bool {
        self.read().map(|t| t.contains(BEGIN_MARKER)).unwrap_or(false)
    }

    pub fn apply(&self, domains: &[String]) -> HostsOutcome {
        let mut clean: Vec<String> = domains.iter().filter_map(|d| normalize_domain(d)).collect();
        clean.sort();
        clean.dedup();
        if clean.is_empty() {
            return self.clear();
        }
        let current = match self.read() {
            Ok(t) => t,
            Err(e) => return classify(e),
        };
        let next = render(&current, &clean);
        if next == current {
            return HostsOutcome::Unchanged;
        }
        if !current.contains(BEGIN_MARKER) {
            // First time we touch this file: keep a copy of the user's version.
            if let Err(e) = backup_once(&self.path, &self.backup_path()) {
                return classify(e);
            }
        }
        match self.write_atomic(&next) {
            Ok(()) => {
                self.flush();
                HostsOutcome::Applied(clean.len())
            }
            Err(e) => classify(e),
        }
    }

    pub fn clear(&self) -> HostsOutcome {
        let current = match self.read() {
            Ok(t) => t,
            Err(e) => return classify(e),
        };
        if !current.contains(BEGIN_MARKER) {
            return HostsOutcome::Unchanged;
        }
        let next = strip_block(&current);
        match self.write_atomic(&next) {
            Ok(()) => {
                self.flush();
                HostsOutcome::Cleared
            }
            Err(e) => classify(e),
        }
    }

    /// Apply and get a guard that clears the block when dropped.
    pub fn apply_guarded(&self, domains: &[String]) -> (HostsOutcome, HostsBlockGuard<'_>) {
        (self.apply(domains), HostsBlockGuard { mgr: self })
    }

    fn write_atomic(&self, text: &str) -> io::Result<()> {
        let dir = self.path.parent().unwrap_or(Path::new("."));
        let tmp = dir.join(format!(
            ".{}.plover-{}.tmp",
            self.path.file_name().unwrap_or_default().to_string_lossy(),
            std::process::id()
        ));
        fs::write(&tmp, text.as_bytes())?;
        // Hosts is sometimes briefly locked by AV / the DNS client; retry.
        let mut last = None;
        for _ in 0..5 {
            match fs::rename(&tmp, &self.path) {
                Ok(()) => return Ok(()),
                Err(e) => {
                    last = Some(e);
                    std::thread::sleep(std::time::Duration::from_millis(60));
                }
            }
        }
        let _ = fs::remove_file(&tmp);
        Err(last.unwrap())
    }

    fn flush(&self) {
        if !self.flush_dns {
            return;
        }
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("ipconfig")
            .arg("/flushdns")
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();
    }
}

pub struct HostsBlockGuard<'a> {
    mgr: &'a HostsManager,
}

impl Drop for HostsBlockGuard<'_> {
    fn drop(&mut self) {
        self.mgr.clear();
    }
}

fn classify(e: io::Error) -> HostsOutcome {
    if e.kind() == io::ErrorKind::PermissionDenied {
        HostsOutcome::SkippedNotElevated
    } else {
        HostsOutcome::Failed(e.to_string())
    }
}

fn backup_once(path: &Path, backup: &Path) -> io::Result<()> {
    if backup.exists() || !path.exists() {
        return Ok(());
    }
    fs::copy(path, backup).map(|_| ())
}

fn newline_of(text: &str) -> &'static str {
    // Windows default is CRLF; keep LF only for files that already use it.
    if text.contains('\n') && !text.contains("\r\n") {
        "\n"
    } else {
        "\r\n"
    }
}

/// Remove the managed block (and the single blank line we add before it).
pub fn strip_block(text: &str) -> String {
    let Some(start) = text.find(BEGIN_MARKER) else {
        return text.to_string();
    };
    let nl = newline_of(text);
    let end = match text[start..].find(END_MARKER) {
        Some(rel) => {
            let after = start + rel + END_MARKER.len();
            if text[after..].starts_with(nl) {
                after + nl.len()
            } else if text[after..].starts_with('\n') {
                after + 1
            } else {
                after
            }
        }
        None => text.len(), // truncated block: drop to EOF
    };
    let mut head = text[..start].to_string();
    // Undo the separator blank line `render` inserted.
    let sep = format!("{nl}{nl}");
    if head.ends_with(&sep) {
        head.truncate(head.len() - nl.len());
    }
    head.push_str(&text[end..]);
    head
}

pub fn render(current: &str, domains: &[String]) -> String {
    let nl = newline_of(current);
    let mut base = strip_block(current);
    if !base.is_empty() && !base.ends_with('\n') {
        base.push_str(nl);
    }
    if !base.is_empty() {
        base.push_str(nl);
    }
    base.push_str(BEGIN_MARKER);
    base.push_str(nl);
    base.push_str("# Managed by Plover while focus mode is on. Removed automatically when focus ends.");
    base.push_str(nl);
    for d in domains {
        base.push_str(&format!("0.0.0.0 {d}{nl}0.0.0.0 www.{d}{nl}"));
    }
    base.push_str(END_MARKER);
    base.push_str(nl);
    base
}
