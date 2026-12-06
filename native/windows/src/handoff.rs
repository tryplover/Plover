//! Link Handoff: open a page another device was looking at.
//!
//! Only `http://` and `https://` URLs are ever passed to `ShellExecuteW`.
//! Anything else (`file:`, `javascript:`, `ms-settings:`, bare paths such as
//! `cmd.exe` or `C:\Windows\...`, UNC paths) is rejected before it can reach
//! the shell, so a hostile hub or peer can't make this machine run a program.

use windows::core::{w, PCWSTR};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

pub const MAX_URL_LEN: usize = 4096;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum UrlError {
    Empty,
    TooLong,
    /// Control characters, whitespace, quotes, backslashes...
    BadCharacters,
    /// Not `http:` / `https:`.
    Scheme,
    MissingHost,
    BadHost,
}

impl std::fmt::Display for UrlError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            UrlError::Empty => "empty URL",
            UrlError::TooLong => "URL too long",
            UrlError::BadCharacters => "URL contains characters that are not allowed",
            UrlError::Scheme => "only http:// and https:// links can be opened",
            UrlError::MissingHost => "URL has no host",
            UrlError::BadHost => "URL host is not valid",
        })
    }
}

/// Validates a handoff URL. Returns it trimmed, with the scheme lower-cased.
pub fn validate_url(raw: &str) -> Result<String, UrlError> {
    let s = raw.trim();
    if s.is_empty() {
        return Err(UrlError::Empty);
    }
    if s.len() > MAX_URL_LEN {
        return Err(UrlError::TooLong);
    }
    if s.chars().any(|c| c.is_control() || c.is_whitespace() || matches!(c, '"' | '\\' | '<' | '>' | '^' | '`')) {
        return Err(UrlError::BadCharacters);
    }
    let lower = s.to_ascii_lowercase();
    let (scheme, rest) = if lower.starts_with("https://") {
        ("https://", &s[8..])
    } else if lower.starts_with("http://") {
        ("http://", &s[7..])
    } else {
        return Err(UrlError::Scheme);
    };
    let authority = &rest[..rest.find(['/', '?', '#']).unwrap_or(rest.len())];
    let host_port = authority.rsplit('@').next().unwrap_or("");
    let host = if let Some(stripped) = host_port.strip_prefix('[') {
        // IPv6 literal.
        match stripped.find(']') {
            Some(i) => &stripped[..i],
            None => return Err(UrlError::BadHost),
        }
    } else {
        match host_port.rfind(':') {
            Some(i) => {
                let port = &host_port[i + 1..];
                if !port.is_empty() && !port.chars().all(|c| c.is_ascii_digit()) {
                    return Err(UrlError::BadHost);
                }
                &host_port[..i]
            }
            None => host_port,
        }
    };
    if host.is_empty() {
        return Err(UrlError::MissingHost);
    }
    if !host.chars().all(|c| c.is_alphanumeric() || matches!(c, '.' | '-' | '_' | ':' | '%')) {
        return Err(UrlError::BadHost);
    }
    Ok(format!("{scheme}{rest}"))
}

/// Opens a validated `http(s)` URL in the default browser.
pub fn open_url(raw: &str) -> Result<(), UrlError> {
    let url = validate_url(raw)?;
    let w = crate::win::wide(&url);
    unsafe {
        // The string starts with http(s)://, so the shell resolves it to the
        // URL protocol handler, never to a file or program on disk.
        ShellExecuteW(None, w!("open"), PCWSTR(w.as_ptr()), None, None, SW_SHOWNORMAL);
    }
    Ok(())
}
