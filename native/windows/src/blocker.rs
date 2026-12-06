//! Blocking decision engine (pure, unit-tested) plus the system-level
//! enforcement layers that don't need a window: hosts file + process suspend.
//!
//! The shield overlay (`shield_window.rs`) and foreground watcher (`app.rs`)
//! call `decide()` for the foreground window and act on the verdict.

use crate::hosts::{HostsManager, HostsOutcome};
use crate::state::{normalize_domain, BlockingMode, FocusSyncState};
use crate::suspend::SuspendGuard;

/// Shell/system processes that are never blocked, in any mode.
pub const SYSTEM_EXEMPT: &[&str] = &[
    "explorer.exe",
    "dwm.exe",
    "shellexperiencehost.exe",
    "startmenuexperiencehost.exe",
    "searchhost.exe",
    "searchapp.exe",
    "lockapp.exe",
    "taskmgr.exe",
    "plover-windows.exe",
    "consent.exe",
    "logonui.exe",
    "winlogon.exe",
    "csrss.exe",
    "sihost.exe",
    "textinputhost.exe",
    "shellhost.exe",
    "ctfmon.exe",
    "applicationframehost.exe",
    "securityhealthsystray.exe",
    "rundll32.exe",
];

pub const BROWSERS: &[&str] = &[
    "chrome.exe",
    "msedge.exe",
    "brave.exe",
    "firefox.exe",
    "opera.exe",
    "vivaldi.exe",
    "arc.exe",
];

/// Cross-platform allowlist ids (macOS bundle ids in the shared state) that
/// have an obvious Windows executable.
const ALLOWLIST_ALIASES: &[(&str, &str)] = &[
    ("com.microsoft.vscode", "code.exe"),
    ("com.apple.terminal", "windowsterminal.exe"),
    ("com.googlecode.iterm2", "windowsterminal.exe"),
    ("com.tryplover.plover", "plover-windows.exe"),
];

/// What the foreground watcher saw.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Target {
    pub pid: u32,
    /// Lowercase file name, e.g. `chrome.exe`.
    pub exe_name: String,
    /// Full image path as reported by Windows.
    pub exe_path: String,
    pub title: String,
    pub url_host: Option<String>,
}

impl Target {
    pub fn new(exe_path: &str, title: &str, url_host: Option<&str>) -> Self {
        let exe_name = exe_path.rsplit(['\\', '/']).next().unwrap_or(exe_path).to_lowercase();
        Self {
            pid: 0,
            exe_name,
            exe_path: exe_path.to_string(),
            title: title.to_string(),
            url_host: url_host.map(str::to_string),
        }
    }

    pub fn is_browser(&self) -> bool {
        BROWSERS.contains(&self.exe_name.as_str())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Verdict {
    Allow(&'static str),
    Block(BlockReason),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum BlockReason {
    /// `all` mode and the app isn't on the allowlist.
    NotAllowlisted(String),
    /// A blocked domain (from URL, title, or app name).
    Domain(String),
}

impl Verdict {
    pub fn is_block(&self) -> bool {
        matches!(self, Verdict::Block(_))
    }
}

impl BlockReason {
    pub fn describe(&self) -> String {
        match self {
            BlockReason::NotAllowlisted(app) => format!("{app} isn't on your focus allowlist"),
            BlockReason::Domain(d) => format!("{d} is on your blocklist"),
        }
    }
}

pub fn is_system_exempt(exe_name: &str) -> bool {
    let n = exe_name.to_lowercase();
    SYSTEM_EXEMPT.contains(&n.as_str())
}

/// Case-insensitive allowlist match by file name (`code.exe` or `code`),
/// full path, or a known cross-platform alias.
pub fn is_allowlisted(target: &Target, allowlist: &[String]) -> bool {
    let path = target.exe_path.to_lowercase().replace('/', "\\");
    allowlist.iter().any(|raw| {
        let entry = raw.trim().to_lowercase();
        if entry.is_empty() {
            return false;
        }
        if entry.contains('\\') || entry.contains('/') {
            let e = entry.replace('/', "\\");
            return path == e || path.ends_with(&format!("\\{}", e.trim_start_matches('\\')));
        }
        if let Some((_, exe)) = ALLOWLIST_ALIASES.iter().find(|(id, _)| *id == entry) {
            return target.exe_name == *exe;
        }
        target.exe_name == entry || target.exe_name == format!("{entry}.exe")
    })
}

fn host_matches(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

fn is_peeked(domain: &str, state: &FocusSyncState, now: u64) -> bool {
    state.active_peeks(now).iter().any(|p| host_matches(domain, p) || host_matches(p, domain))
}

/// `youtube.com` -> `youtube`
fn domain_stem(domain: &str) -> &str {
    domain.split('.').next().unwrap_or(domain)
}

fn contains_word(haystack_lower: &str, word: &str) -> bool {
    haystack_lower
        .split(|c: char| !c.is_ascii_alphanumeric())
        .any(|tok| tok == word)
}

/// Finds which blocked domain (if any) this window is showing.
pub fn matched_blocked_domain(target: &Target, state: &FocusSyncState) -> Option<String> {
    let title_lower = target.title.to_lowercase();
    let mut hosts: Vec<String> = Vec::new();
    if let Some(h) = target.url_host.as_deref().and_then(normalize_domain) {
        hosts.push(h);
    }
    hosts.extend(crate::context::domains_in_text(&target.title));
    let exe_stem = target.exe_name.trim_end_matches(".exe");
    for d in &state.blocked_domains {
        if hosts.iter().any(|h| host_matches(h, d)) {
            return Some(d.clone());
        }
        let stem = domain_stem(d);
        // Native apps named after the site (tiktok.exe, discord.exe, ...).
        if stem.len() >= 3 && exe_stem == stem {
            return Some(d.clone());
        }
        // Browser tab titles: "Video - YouTube - Google Chrome".
        if target.is_browser() && target.url_host.is_none() && stem.len() >= 4 && contains_word(&title_lower, stem) {
            return Some(d.clone());
        }
    }
    None
}

/// The core policy. Pure: same inputs, same answer.
pub fn decide(state: &FocusSyncState, target: &Target, now: u64) -> Verdict {
    if !state.effective_focus(now) {
        return Verdict::Allow("focus off");
    }
    if target.exe_name.is_empty() {
        return Verdict::Allow("no foreground app");
    }
    if is_system_exempt(&target.exe_name) {
        return Verdict::Allow("system process");
    }
    if let Some(domain) = matched_blocked_domain(target, state) {
        if is_peeked(&domain, state, now) {
            return Verdict::Allow("peek");
        }
        return Verdict::Block(BlockReason::Domain(domain));
    }
    match state.blocking_mode {
        BlockingMode::Blocklist => Verdict::Allow("not on blocklist"),
        BlockingMode::All => {
            if is_allowlisted(target, &state.allowlisted_apps) {
                return Verdict::Allow("allowlisted");
            }
            if let Some(host) = target.url_host.as_deref().and_then(normalize_domain) {
                if state.active_peeks(now).iter().any(|p| host_matches(&host, p)) {
                    return Verdict::Allow("peek");
                }
            }
            Verdict::Block(BlockReason::NotAllowlisted(target.exe_name.clone()))
        }
    }
}

/// Domains that should be in the hosts file right now (blocked minus peeks).
pub fn hosts_domains(state: &FocusSyncState, now: u64) -> Vec<String> {
    if !state.effective_focus(now) {
        return Vec::new();
    }
    let mut out: Vec<String> = state
        .blocked_domains
        .iter()
        .filter(|d| !is_peeked(d, state, now))
        .cloned()
        .collect();
    out.sort();
    out.dedup();
    out
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EnforcementStatus {
    pub armed: bool,
    pub hosts: String,
    pub suspended: usize,
}

/// Window-less enforcement layers. Dropping it removes the hosts block and
/// resumes every process it suspended.
pub struct Enforcer {
    hosts: Option<HostsManager>,
    hosts_applied: Option<Vec<String>>,
    hosts_status: String,
    pub suspend: Option<SuspendGuard>,
}

impl Enforcer {
    pub fn new(hosts: Option<HostsManager>, suspend_blocked: bool) -> Self {
        Self {
            hosts_status: if hosts.is_some() { "idle".into() } else { "disabled".into() },
            hosts,
            hosts_applied: None,
            suspend: suspend_blocked.then(SuspendGuard::new),
        }
    }

    /// Bring the hosts layer in line with `state`; cheap when nothing changed.
    pub fn reconcile(&mut self, state: &FocusSyncState, now: u64) -> EnforcementStatus {
        let armed = state.effective_focus(now);
        let wanted = hosts_domains(state, now);
        if let Some(hm) = &self.hosts {
            if self.hosts_applied.as_ref() != Some(&wanted) {
                let outcome = if wanted.is_empty() { hm.clear() } else { hm.apply(&wanted) };
                self.hosts_status = match &outcome {
                    HostsOutcome::Applied(n) => format!("blocking {n} domains"),
                    HostsOutcome::Cleared => "idle".into(),
                    HostsOutcome::Unchanged => self.hosts_status.clone(),
                    HostsOutcome::SkippedNotElevated => "needs admin (skipped)".into(),
                    HostsOutcome::Failed(e) => format!("error: {e}"),
                };
                if !matches!(outcome, HostsOutcome::Failed(_)) {
                    self.hosts_applied = Some(wanted);
                }
            }
        }
        if !armed {
            if let Some(s) = &mut self.suspend {
                s.resume_all();
            }
        }
        EnforcementStatus {
            armed,
            hosts: self.hosts_status.clone(),
            suspended: self.suspend.as_ref().map_or(0, |s| s.count()),
        }
    }

    pub fn suspend_pid(&mut self, pid: u32) -> bool {
        match &mut self.suspend {
            Some(s) if pid != std::process::id() && pid > 4 => s.suspend(pid).is_ok(),
            _ => false,
        }
    }

    pub fn capability(&self) -> String {
        let mut parts = vec!["win32-shield"];
        match &self.hosts_status {
            s if s.starts_with("needs admin") => parts.push("hosts-needs-admin"),
            _ if self.hosts.is_some() => parts.push("hosts"),
            _ => {}
        }
        if self.suspend.is_some() {
            parts.push("suspend");
        }
        parts.join("+")
    }

    /// Remove all system-level effects now (also runs on Drop).
    pub fn release_all(&mut self) {
        if let Some(s) = &mut self.suspend {
            s.resume_all();
        }
        if let Some(hm) = &self.hosts {
            if self.hosts_applied.as_ref().is_none_or(|v| !v.is_empty()) {
                hm.clear();
            }
            self.hosts_applied = Some(Vec::new());
            self.hosts_status = "idle".into();
        }
    }
}

impl Drop for Enforcer {
    fn drop(&mut self) {
        self.release_all();
    }
}
