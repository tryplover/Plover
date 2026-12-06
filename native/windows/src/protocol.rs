//! Plover Continuity wire types (Universal Clipboard, Plover Drop, Link
//! Handoff) and the typed Sync Hub event stream.
//!
//! Every field is `#[serde(default)]` so a partial or older payload still
//! parses; `FocusSyncState` carries these as optional extras, so hubs that
//! predate Continuity keep working unchanged.

use crate::http::SseEvent;
use crate::state::FocusSyncState;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ClipKind {
    #[default]
    Text,
    Url,
    /// Anything a newer hub may add (images, rich text, ...). Never applied.
    #[serde(other)]
    Unknown,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ClipboardItem {
    pub id: String,
    pub kind: ClipKind,
    pub text: String,
    pub url: Option<String>,
    pub hash: Option<String>,
    pub source_device_id: String,
    pub source_device_name: Option<String>,
    pub created_at: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct FileDrop {
    pub id: String,
    pub filename: String,
    pub mime_type: Option<String>,
    pub size_bytes: u64,
    pub sha256: Option<String>,
    pub source_device_id: String,
    pub source_device_name: Option<String>,
    pub target_device_id: Option<String>,
    pub download_path: Option<String>,
    pub created_at: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct LinkHandoff {
    pub id: String,
    pub url: String,
    pub title: Option<String>,
    pub source_device_id: String,
    pub source_device_name: Option<String>,
    pub target_device_id: Option<String>,
    pub created_at: u64,
}

impl ClipboardItem {
    /// Human name of the sender for notifications.
    pub fn sender(&self) -> &str {
        sender_name(self.source_device_name.as_deref(), &self.source_device_id)
    }
}

impl FileDrop {
    pub fn sender(&self) -> &str {
        sender_name(self.source_device_name.as_deref(), &self.source_device_id)
    }

    /// Incoming for `me`: sent by another device, to us or to everyone.
    pub fn is_for(&self, me: &str) -> bool {
        is_incoming(&self.source_device_id, self.target_device_id.as_deref(), me)
    }
}

impl LinkHandoff {
    pub fn sender(&self) -> &str {
        sender_name(self.source_device_name.as_deref(), &self.source_device_id)
    }

    pub fn is_for(&self, me: &str) -> bool {
        is_incoming(&self.source_device_id, self.target_device_id.as_deref(), me)
    }
}

fn sender_name<'a>(name: Option<&'a str>, id: &'a str) -> &'a str {
    match name {
        Some(n) if !n.trim().is_empty() => n,
        _ if !id.is_empty() => id,
        _ => "another device",
    }
}

/// `source != me` and (`target` is unset/empty or equals `me`).
pub fn is_incoming(source: &str, target: Option<&str>, me: &str) -> bool {
    source != me && target.is_none_or(|t| t.is_empty() || t == me)
}

/// A typed event from `GET /v1/events`.
#[derive(Debug, Clone, PartialEq)]
pub enum HubEvent {
    State(Box<FocusSyncState>),
    Clipboard(ClipboardItem),
    File(FileDrop),
    Handoff(LinkHandoff),
}

impl HubEvent {
    /// Decode one SSE event. `Ok(None)` for event names this client doesn't
    /// know (forward compatible); `Err` for a known name with a bad body.
    pub fn from_sse(ev: &SseEvent) -> Result<Option<HubEvent>, serde_json::Error> {
        Ok(Some(match ev.event.as_str() {
            "state" => HubEvent::State(Box::new(serde_json::from_str(&ev.data)?)),
            "clipboard" => HubEvent::Clipboard(serde_json::from_str(&ev.data)?),
            "file" | "drop" => HubEvent::File(serde_json::from_str(&ev.data)?),
            "handoff" => HubEvent::Handoff(serde_json::from_str(&ev.data)?),
            _ => return Ok(None),
        }))
    }

    pub fn name(&self) -> &'static str {
        match self {
            HubEvent::State(_) => "state",
            HubEvent::Clipboard(_) => "clipboard",
            HubEvent::File(_) => "file",
            HubEvent::Handoff(_) => "handoff",
        }
    }
}
