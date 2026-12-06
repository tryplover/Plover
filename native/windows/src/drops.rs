//! Plover Drop: cross-device file sharing through the Sync Hub.
//!
//! * Outgoing: files dragged onto the buddy (or `--send-file`) are uploaded
//!   with `POST /v1/files`.
//! * Incoming: drops from other devices are downloaded to the drops folder
//!   (default `%USERPROFILE%\Downloads\Plover Drop`), verified against the
//!   hub's SHA-256, written atomically, and recorded in a ledger so each drop
//!   id is saved exactly once, across restarts too.
//!
//! The sender controls the filename, so it is sanitised to a single plain
//! path component: no separators, drive letters, `..`, reserved device names
//! or ADS colons can ever leave the drops folder.

use crate::hash::sha256_hex;
use crate::protocol::FileDrop;
use crate::sync::{SyncClient, SyncError, MAX_DROP_BYTES};
use std::collections::HashSet;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

const LEDGER: &str = ".plover-drops-received";
const MAX_NAME_CHARS: usize = 160;
const FALLBACK_NAME: &str = "Plover Drop file";

/// Default incoming folder: `%USERPROFILE%\Downloads\Plover Drop`.
pub fn default_drops_dir() -> PathBuf {
    let home = std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    home.join("Downloads").join("Plover Drop")
}

/// Reduces a sender-supplied name to one safe Windows filename.
pub fn sanitize_filename(raw: &str) -> String {
    // Keep only the last path component, whichever separator was used.
    let base = raw.rsplit(['/', '\\']).next().unwrap_or("");
    let mut out: String = base
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();
    // Windows silently drops trailing dots/spaces; leading ones hide files.
    out = out.trim_matches(|c: char| c == ' ' || c == '.').to_string();
    if out.is_empty() {
        return FALLBACK_NAME.into();
    }
    let stem_upper = out.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    let reserved = matches!(stem_upper.as_str(), "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$")
        || ((stem_upper.starts_with("COM") || stem_upper.starts_with("LPT"))
            && stem_upper.len() == 4
            && stem_upper.as_bytes()[3].is_ascii_digit());
    if reserved {
        out = format!("_{out}");
    }
    if out.chars().count() > MAX_NAME_CHARS {
        let (stem, ext) = split_ext(&out);
        let ext: String = ext.chars().take(16).collect();
        let keep = MAX_NAME_CHARS.saturating_sub(ext.chars().count());
        out = format!("{}{}", stem.chars().take(keep).collect::<String>(), ext);
    }
    out
}

/// ("CS341 Lecture 4", ".pdf"); no extension -> (name, "").
fn split_ext(name: &str) -> (&str, &str) {
    match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    }
}

/// `dir/name`, or `dir/name (1).ext`, `(2)`, ... if taken.
pub fn unique_path(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let (stem, ext) = split_ext(name);
    (1..10_000)
        .map(|i| dir.join(format!("{stem} ({i}){ext}")))
        .find(|p| !p.exists())
        .unwrap_or_else(|| dir.join(format!("{stem} ({}){ext}", crate::state::now_ms())))
}

/// MIME type from the extension (for the upload's Content-Type).
pub fn mime_for(name: &str) -> &'static str {
    let ext = split_ext(name).1.trim_start_matches('.').to_ascii_lowercase();
    match ext.as_str() {
        "pdf" => "application/pdf",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "heic" => "image/heic",
        "svg" => "image/svg+xml",
        "txt" | "md" | "log" | "csv" => "text/plain",
        "html" | "htm" => "text/html",
        "json" => "application/json",
        "zip" => "application/zip",
        "mp4" => "video/mp4",
        "mov" => "video/quicktime",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pptx" => "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        _ => "application/octet-stream",
    }
}

#[derive(Debug)]
pub enum DropError {
    Sync(SyncError),
    Io(std::io::Error),
    TooLarge(u64),
    HashMismatch { expected: String, actual: String },
}

impl std::fmt::Display for DropError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DropError::Sync(e) => write!(f, "{e}"),
            DropError::Io(e) => write!(f, "disk: {e}"),
            DropError::TooLarge(n) => write!(f, "{n} bytes is over the 50 MB Plover Drop limit"),
            DropError::HashMismatch { expected, actual } => {
                write!(f, "SHA-256 mismatch (hub {expected}, got {actual}); file discarded")
            }
        }
    }
}
impl std::error::Error for DropError {}

/// Downloads incoming drops into one folder, once per drop id.
pub struct DropReceiver {
    pub dir: PathBuf,
    seen: Mutex<HashSet<String>>,
}

impl DropReceiver {
    pub fn new(dir: PathBuf) -> Self {
        let seen = std::fs::read_to_string(dir.join(LEDGER))
            .map(|t| t.lines().map(str::trim).filter(|l| !l.is_empty()).map(String::from).collect())
            .unwrap_or_default();
        Self { dir, seen: Mutex::new(seen) }
    }

    pub fn already_received(&self, id: &str) -> bool {
        self.seen.lock().unwrap().contains(id)
    }

    /// Claims `id` for download. False if it was already claimed/received.
    pub fn claim(&self, id: &str) -> bool {
        !id.is_empty() && self.seen.lock().unwrap().insert(id.to_string())
    }

    /// Releases a claim after a failed download so a later state can retry.
    pub fn unclaim(&self, id: &str) {
        self.seen.lock().unwrap().remove(id);
    }

    fn record(&self, id: &str) {
        let _ = std::fs::create_dir_all(&self.dir);
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(self.dir.join(LEDGER)) {
            let _ = writeln!(f, "{id}");
        }
    }

    /// Fetches, verifies and saves one drop. Caller must `claim` first.
    pub fn download(&self, client: &SyncClient, drop: &FileDrop) -> Result<PathBuf, DropError> {
        if drop.size_bytes > MAX_DROP_BYTES {
            return Err(DropError::TooLarge(drop.size_bytes));
        }
        let bytes = client.download_file(drop).map_err(DropError::Sync)?;
        self.save(drop, &bytes)
    }

    /// Verifies `bytes` against the drop's SHA-256 and writes them atomically.
    pub fn save(&self, drop: &FileDrop, bytes: &[u8]) -> Result<PathBuf, DropError> {
        if bytes.len() as u64 > MAX_DROP_BYTES {
            return Err(DropError::TooLarge(bytes.len() as u64));
        }
        let actual = sha256_hex(bytes);
        if let Some(expected) = drop.sha256.as_deref().filter(|h| !h.is_empty()) {
            if !expected.eq_ignore_ascii_case(&actual) {
                return Err(DropError::HashMismatch { expected: expected.to_string(), actual });
            }
        }
        std::fs::create_dir_all(&self.dir).map_err(DropError::Io)?;
        let name = sanitize_filename(&drop.filename);
        let dest = unique_path(&self.dir, &name);
        // Belt and braces: the final path must sit directly in the drops dir.
        if dest.parent() != Some(self.dir.as_path()) {
            return Err(DropError::Io(std::io::Error::new(std::io::ErrorKind::InvalidInput, "unsafe filename")));
        }
        let tmp = self.dir.join(format!(".{}.partial", sanitize_filename(&drop.id)));
        std::fs::write(&tmp, bytes).map_err(DropError::Io)?;
        if let Err(e) = std::fs::rename(&tmp, &dest) {
            let _ = std::fs::remove_file(&tmp);
            return Err(DropError::Io(e));
        }
        self.record(&drop.id);
        Ok(dest)
    }
}
