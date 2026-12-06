//! FocusSyncState v1 wire types.
//!
//! Mirrors `shared/sync-protocol/focus-sync-state.schema.json` field-for-field
//! (camelCase on the wire). Unknown fields are ignored so newer hubs keep working.

pub use crate::protocol::{ClipboardItem, FileDrop, LinkHandoff};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum BlockingMode {
    #[default]
    All,
    Blocklist,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Platform {
    Macos,
    Ipados,
    Ios,
    Windows,
    Chrome,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ScreenContext {
    #[serde(default)]
    pub app: Option<String>,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub url_host: Option<String>,
    #[serde(default)]
    pub ocr_snippet: Option<String>,
    #[serde(default)]
    pub summary: Option<String>,
    /// One of the schema's enum values; this client always sends `win32-uia`.
    #[serde(default)]
    pub source: Option<String>,
    #[serde(default)]
    pub confidence: Option<f64>,
    pub captured_at: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    pub device_id: String,
    pub name: String,
    pub platform: Platform,
    pub online: bool,
    pub last_seen: u64,
    pub shield_active: bool,
    #[serde(default)]
    pub blocking_capability: Option<String>,
    #[serde(default)]
    pub screen_context: Option<ScreenContext>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusSyncState {
    pub version: u32,
    pub revision: u64,
    pub updated_at: u64,
    pub updated_by: String,
    pub focus_active: bool,
    pub blocking_mode: BlockingMode,
    #[serde(default)]
    pub started_at: Option<u64>,
    #[serde(default)]
    pub ends_at: Option<u64>,
    #[serde(default)]
    pub task_title: Option<String>,
    #[serde(default)]
    pub step_title: Option<String>,
    pub blocked_domains: Vec<String>,
    pub allowlisted_apps: Vec<String>,
    /// domain -> epoch-ms until which the domain may be visited.
    pub peeks: BTreeMap<String, u64>,
    pub devices: BTreeMap<String, DeviceInfo>,
    // ---- Plover Continuity (optional; absent on older hubs) ----
    /// Latest Universal Clipboard item.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub clipboard: Option<ClipboardItem>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub recent_clips: Vec<ClipboardItem>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub handoffs: Vec<LinkHandoff>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub drops: Vec<FileDrop>,
}

pub const DEFAULT_BLOCKED_DOMAINS: &[&str] = &[
    "youtube.com",
    "reddit.com",
    "x.com",
    "instagram.com",
    "tiktok.com",
    "facebook.com",
];

pub const DEFAULT_ALLOWLIST: &[&str] = &["code.exe", "windowsterminal.exe", "plover-windows.exe"];

impl FocusSyncState {
    /// Same defaults as the hub's `createInitialState`, used when running offline.
    pub fn initial(now: u64) -> Self {
        Self {
            version: 1,
            revision: 0,
            updated_at: now,
            updated_by: "plover-windows:local".into(),
            focus_active: false,
            blocking_mode: BlockingMode::All,
            started_at: None,
            ends_at: None,
            task_title: None,
            step_title: None,
            blocked_domains: DEFAULT_BLOCKED_DOMAINS.iter().map(|s| s.to_string()).collect(),
            allowlisted_apps: DEFAULT_ALLOWLIST.iter().map(|s| s.to_string()).collect(),
            peeks: BTreeMap::new(),
            devices: BTreeMap::new(),
            clipboard: None,
            recent_clips: Vec::new(),
            handoffs: Vec::new(),
            drops: Vec::new(),
        }
    }

    /// Focus is on and the timer (if any) has not run out. The hub expires
    /// sessions itself; this guards the offline case and clock skew.
    pub fn effective_focus(&self, now: u64) -> bool {
        self.focus_active && self.ends_at.is_none_or(|end| now < end)
    }

    pub fn remaining_ms(&self, now: u64) -> Option<u64> {
        if !self.effective_focus(now) {
            return None;
        }
        self.ends_at.map(|end| end.saturating_sub(now))
    }

    /// Domains whose peek window is still open.
    pub fn active_peeks(&self, now: u64) -> Vec<&str> {
        self.peeks
            .iter()
            .filter(|(_, until)| **until > now)
            .map(|(d, _)| d.as_str())
            .collect()
    }

    /// Apply a patch locally with the hub's semantics (used offline).
    pub fn apply_local_patch(&mut self, patch: &serde_json::Value, now: u64) {
        let obj = match patch.as_object() {
            Some(o) => o,
            None => return,
        };
        if let Some(active) = obj.get("focusActive").and_then(|v| v.as_bool()) {
            self.focus_active = active;
            if !active {
                self.started_at = None;
                self.ends_at = None;
                self.peeks.clear();
            }
        }
        if let Some(mode) = obj.get("blockingMode").and_then(|v| v.as_str()) {
            match mode {
                "all" => self.blocking_mode = BlockingMode::All,
                "blocklist" => self.blocking_mode = BlockingMode::Blocklist,
                _ => {}
            }
        }
        if let Some(v) = obj.get("startedAt") {
            self.started_at = v.as_u64();
        }
        if let Some(v) = obj.get("endsAt") {
            self.ends_at = v.as_u64();
        }
        if let Some(v) = obj.get("taskTitle") {
            self.task_title = v.as_str().map(str::to_string);
        }
        if let Some(v) = obj.get("stepTitle") {
            self.step_title = v.as_str().map(str::to_string);
        }
        if let Some(arr) = obj.get("blockedDomains").and_then(|v| v.as_array()) {
            let mut out: Vec<String> = Vec::new();
            for d in arr.iter().filter_map(|v| v.as_str()) {
                if let Some(n) = normalize_domain(d) {
                    if !out.contains(&n) {
                        out.push(n);
                    }
                }
            }
            self.blocked_domains = out;
        }
        if let Some(arr) = obj.get("allowlistedApps").and_then(|v| v.as_array()) {
            let mut out: Vec<String> = Vec::new();
            for a in arr.iter().filter_map(|v| v.as_str()).map(str::trim) {
                if !a.is_empty() && !out.iter().any(|x| x == a) {
                    out.push(a.to_string());
                }
            }
            self.allowlisted_apps = out;
        }
        if let Some(peeks) = obj.get("peeks").and_then(|v| v.as_object()) {
            self.peeks = peeks
                .iter()
                .filter_map(|(k, v)| Some((normalize_domain(k)?, v.as_u64()?)))
                .filter(|(_, until)| *until > now)
                .collect();
        }
        if let Some(by) = obj.get("updatedBy").and_then(|v| v.as_str()) {
            if !by.trim().is_empty() {
                self.updated_by = by.trim().to_string();
            }
        }
        self.updated_at = now;
        self.revision += 1;
    }
}

/// Port of the hub's `normalizeDomain` (shortcuts, URL stripping, `www.`).
pub fn normalize_domain(raw: &str) -> Option<String> {
    let mut v = raw.trim().to_lowercase();
    if v.is_empty() {
        return None;
    }
    let shortcut = match v.as_str() {
        "yt" => Some("youtube.com"),
        "fb" => Some("facebook.com"),
        "ig" | "insta" => Some("instagram.com"),
        "x" | "tw" => Some("x.com"),
        _ => None,
    };
    if let Some(s) = shortcut {
        return Some(s.to_string());
    }
    if let Some(idx) = v.find("://") {
        if v[..idx].chars().all(|c| c.is_ascii_alphabetic()) {
            v = v[idx + 3..].to_string();
        }
    }
    if let Some(cut) = v.find(['/', '?', '#']) {
        v.truncate(cut);
    }
    if let Some(rest) = v.strip_prefix("www.") {
        v = rest.to_string();
    }
    if let Some(colon) = v.rfind(':') {
        if v[colon + 1..].chars().all(|c| c.is_ascii_digit()) {
            v.truncate(colon);
        }
    }
    if !v.contains('.') {
        v.push_str(".com");
    }
    let valid_chars = v.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '-');
    let tld = v.rsplit('.').next().unwrap_or("");
    if !valid_chars || tld.len() < 2 || !tld.chars().all(|c| c.is_ascii_lowercase()) || v.starts_with('.') {
        return None;
    }
    Some(v)
}

pub fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn format_mmss(ms: u64) -> String {
    let s = ms / 1000;
    if s >= 3600 {
        format!("{}:{:02}:{:02}", s / 3600, (s % 3600) / 60, s % 60)
    } else {
        format!("{}:{:02}", s / 60, s % 60)
    }
}
