#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_DOMAINS = [
  "youtube.com",
  "reddit.com",
  "x.com",
  "instagram.com",
  "tiktok.com",
  "facebook.com",
];

const DEFAULT_ALLOWLIST = [
  "com.tryplover.plover",
  "com.jeffguo.plover",
  "com.jeffguo.plover.mac",
  "com.apple.dt.Xcode",
  "com.microsoft.VSCode",
  "com.apple.Terminal",
  "com.googlecode.iterm2",
  "code.exe",
  "windowsterminal.exe",
  "plover-windows.exe",
];

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const DEVICE_STALE_MS = 45_000;
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_CLIPS = 20;
const MAX_DROPS = 30;
const MAX_HANDOFFS = 20;

export function normalizeDomain(raw) {
  if (typeof raw !== "string") return null;
  let value = raw.trim().toLowerCase();
  if (!value) return null;
  const shortcuts = {
    yt: "youtube.com",
    fb: "facebook.com",
    ig: "instagram.com",
    insta: "instagram.com",
    x: "x.com",
    tw: "x.com",
  };
  if (shortcuts[value]) return shortcuts[value];
  value = value.replace(/^[a-z]+:\/\//, "").split(/[/?#]/)[0];
  value = value.replace(/^www\./, "").replace(/:\d+$/, "");
  if (!value.includes(".")) value = `${value}.com`;
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(value)) return null;
  return value;
}

export function extractUrl(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }
  return null;
}

function sanitizeFilename(raw) {
  const base = path.basename(String(raw || "file.bin")).replace(/[^\w.\- ()+]/g, "_");
  return base.slice(0, 180) || "file.bin";
}

export function createInitialState(now = Date.now()) {
  return {
    version: 1,
    revision: 0,
    updatedAt: now,
    updatedBy: "sync-hub",
    focusActive: false,
    blockingMode: "all",
    startedAt: null,
    endsAt: null,
    taskTitle: null,
    stepTitle: null,
    blockedDomains: [...DEFAULT_DOMAINS],
    allowlistedApps: [...DEFAULT_ALLOWLIST],
    peeks: {},
    clipboard: null,
    recentClips: [],
    drops: [],
    handoffs: [],
    devices: {},
  };
}

function encodeWsFrame(opcode, payloadBuffer) {
  const len = payloadBuffer.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuffer]);
}

function parseWsFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const b0 = buffer[offset];
    const b1 = buffer[offset + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let pos = offset + 2;
    if (payloadLen === 126) {
      if (pos + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(pos);
      pos += 2;
    } else if (payloadLen === 127) {
      if (pos + 8 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(pos));
      pos += 8;
    }
    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + payloadLen > buffer.length) break;
    const mask = masked ? buffer.subarray(pos, pos + 4) : null;
    pos += maskLen;
    const payload = Buffer.from(buffer.subarray(pos, pos + payloadLen));
    if (mask) {
      for (let i = 0; i < payload.length; i++) {
        payload[i] ^= mask[i % 4];
      }
    }
    frames.push({ opcode, payload });
    offset = pos + payloadLen;
  }
  return { frames, remaining: buffer.subarray(offset) };
}

function renderDashboardHtml(tokenRequired) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Plover Cross-Device Hub &amp; Continuity</title>
<style>
  :root {
    --bg: #f3eee1; --surface: #faf6ec; --ink: #2f4236; --sand: #d9cfb4;
    --sage: #5e7f6b; --danger: #9a453c; --amber: #e3b55b;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #243329; --surface: #2f4236; --ink: #f3eee1; --sand: rgba(217,207,180,0.28);
      --sage: #a8c9b3; --danger: #e7b6ae; --amber: #e3b55b;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); padding: 24px; }
  .wrap { max-width: 1020px; margin: 0 auto; display: grid; gap: 16px; }
  .card { background: var(--surface); border: 1px solid var(--sand); border-radius: 14px; padding: 20px; }
  .row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
  .btn { cursor: pointer; border-radius: 8px; padding: 10px 16px; font-weight: 600; font-size: 14px; border: 1px solid var(--sand); background: transparent; color: var(--ink); min-height: 44px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
  .btn-brand { background: #5e7f6b; color: #f3eee1; border-color: #5e7f6b; }
  .btn-danger { border-color: var(--danger); color: var(--danger); }
  .pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; border: 1px solid var(--sand); }
  .pill.on { background: #5e7f6b; color: #f3eee1; border-color: #5e7f6b; }
  .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
  .devices { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
  .dev, .item { border: 1px solid var(--sand); border-radius: 12px; padding: 12px 14px; display: grid; gap: 6px; }
  .dropzone { border: 2px dashed var(--sand); border-radius: 12px; padding: 20px; text-align: center; cursor: pointer; }
  .dropzone.over { border-color: #5e7f6b; background: rgba(94,127,107,0.1); }
  .muted { opacity: 0.72; font-size: 13px; }
  input, select, textarea { padding: 10px 12px; border-radius: 8px; border: 1px solid var(--sand); background: var(--bg); color: var(--ink); font-size: 14px; min-height: 44px; font-family: inherit; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
  .list { display: grid; gap: 8px; margin-top: 12px; max-height: 280px; overflow: auto; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="row">
      <div>
        <div class="muted">PLOVER CROSS-DEVICE HUB · FOCUS + CONTINUITY</div>
        <h1 style="margin:4px 0 0;font-size:24px" id="statusTitle">Connecting…</h1>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="pill" id="modePill">—</span>
        <span class="pill mono" id="timerPill">—</span>
      </div>
    </div>
    <div class="row" style="margin-top:16px">
      <input id="taskInput" placeholder="What are you working on?" style="flex:1;min-width:220px" />
      <select id="modeSelect">
        <option value="all">Block ALL screen time (allowlist only)</option>
        <option value="blocklist">Blocklist only</option>
      </select>
      <select id="minsSelect">
        <option value="25">25 min</option>
        <option value="50">50 min</option>
        <option value="15">15 min</option>
        <option value="5">5 min (test)</option>
      </select>
      <button class="btn btn-brand" id="startBtn">Lock in all devices</button>
      <button class="btn btn-danger" id="stopBtn" style="display:none">End focus</button>
    </div>
    ${tokenRequired ? '<div style="margin-top:12px"><input id="tokenInput" placeholder="Bearer token" style="width:260px" /></div>' : ""}
  </div>

  <div class="grid2">
    <div class="card">
      <div class="row" style="margin-bottom:10px">
        <strong>Universal Clipboard &amp; Link Handoff</strong>
        <span class="muted">Mac ↔ Windows ↔ iPad ↔ iPhone</span>
      </div>
      <div class="row">
        <input id="clipInput" placeholder="Paste text or link to sync everywhere…" style="flex:1;min-width:180px" />
        <button class="btn btn-brand" id="sendClipBtn">Sync Clip</button>
        <button class="btn" id="handoffBtn">Open Link</button>
      </div>
      <div class="list" id="clipsList"></div>
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:10px">
        <strong>Plover Drop (Cross-OS AirDrop)</strong>
        <span class="muted">Up to 50 MB</span>
      </div>
      <div class="dropzone" id="dropzone">
        <div>Drop any file here or <u>click to pick</u></div>
        <div class="muted" style="margin-top:4px">Instantly available on Mac, Windows, iPad &amp; iPhone</div>
        <input type="file" id="fileInput" style="display:none" multiple />
      </div>
      <div class="list" id="dropsList"></div>
    </div>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <strong>Connected Devices &amp; Live Screen Context</strong>
      <span class="muted" id="revLabel">rev 0</span>
    </div>
    <div class="devices" id="devicesGrid"></div>
  </div>
</div>
<script>
  let state = null;
  const authHeaders = () => {
    const t = document.getElementById("tokenInput")?.value?.trim();
    return t ? { Authorization: "Bearer " + t } : {};
  };
  const esc = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
  function fmtLeft(endsAt) {
    if (!endsAt) return "Idle";
    const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function fmtSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }
  function render() {
    if (!state) return;
    document.getElementById("statusTitle").textContent = state.focusActive
      ? ("Focus ON" + (state.taskTitle ? " — " + state.taskTitle : ""))
      : "Plover is resting";
    const mp = document.getElementById("modePill");
    mp.textContent = state.blockingMode === "all" ? "Block ALL" : "Blocklist";
    mp.className = "pill" + (state.focusActive ? " on" : "");
    document.getElementById("timerPill").textContent = state.focusActive ? fmtLeft(state.endsAt) : "Idle";
    document.getElementById("stopBtn").style.display = state.focusActive ? "" : "none";
    document.getElementById("revLabel").textContent = "rev " + state.revision;

    const clips = state.recentClips || [];
    document.getElementById("clipsList").innerHTML = clips.length
      ? clips.map(c =>
          '<div class="item"><div class="row"><span class="pill">' + esc(c.kind) + ' · ' + esc(c.sourceDeviceName) + '</span>' +
          '<div style="display:flex;gap:6px">' +
          '<button class="btn" style="min-height:32px;padding:4px 10px" onclick="copyText(' + JSON.stringify(c.text) + ')">Copy</button>' +
          (c.url ? '<a class="btn btn-brand" style="min-height:32px;padding:4px 10px" target="_blank" href="' + esc(c.url) + '">Open</a>' : '') +
          '</div></div><div class="mono" style="word-break:break-all">' + esc(c.text.slice(0, 220)) + '</div></div>'
        ).join("")
      : '<div class="muted">Copy anything on Mac, Windows, or iPad to see it here.</div>';

    const drops = state.drops || [];
    document.getElementById("dropsList").innerHTML = drops.length
      ? drops.map(f =>
          '<div class="item"><div class="row"><div><strong>' + esc(f.filename) + '</strong><div class="muted">' + fmtSize(f.sizeBytes) + ' · from ' + esc(f.sourceDeviceName) + '</div></div>' +
          '<a class="btn btn-brand" style="min-height:34px;padding:6px 12px" href="' + esc(f.downloadPath) + '" download="' + esc(f.filename) + '">Download</a></div></div>'
        ).join("")
      : '<div class="muted">No files dropped yet.</div>';

    const grid = document.getElementById("devicesGrid");
    const list = Object.values(state.devices || {});
    grid.innerHTML = list.length
      ? list.map(d => {
          const ctx = d.screenContext;
          const ctxLine = ctx ? [ctx.app, ctx.title, ctx.summary || ctx.ocrSnippet].filter(Boolean).join(" · ") : "No screen context yet";
          return '<div class="dev"><div class="row"><strong>' + esc(d.name) + '</strong><span class="pill ' + (d.shieldActive ? 'on' : '') + '">' + esc(d.platform) + (d.shieldActive ? ' · SHIELD' : '') + '</span></div>' +
            '<div class="muted">' + (d.online ? 'Online' : 'Stale') + ' · ' + esc(d.blockingCapability || 'ready') + '</div>' +
            '<div style="font-size:13px">' + esc(ctxLine) + '</div>' +
            (ctx?.source ? '<div class="muted mono">source: ' + esc(ctx.source) + '</div>' : '') + '</div>';
        }).join("")
      : '<div class="muted">No devices reporting yet. Open Plover on macOS, iPad, iPhone, or Windows.</div>';
  }
  window.copyText = (t) => navigator.clipboard?.writeText(t);
  async function patch(body) {
    const res = await fetch("/v1/state", { method: "PATCH", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify(body) });
    if (res.ok) { state = await res.json(); render(); }
  }
  document.getElementById("startBtn").onclick = () => {
    const mins = Number(document.getElementById("minsSelect").value || 25);
    const now = Date.now();
    patch({ updatedBy: "web-dashboard", focusActive: true, blockingMode: document.getElementById("modeSelect").value, startedAt: now, endsAt: now + mins * 60_000, taskTitle: document.getElementById("taskInput").value.trim() || "Deep work session" });
  };
  document.getElementById("stopBtn").onclick = () => patch({ updatedBy: "web-dashboard", focusActive: false, startedAt: null, endsAt: null });
  document.getElementById("sendClipBtn").onclick = async () => {
    const text = document.getElementById("clipInput").value.trim();
    if (!text) return;
    await fetch("/v1/clipboard", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ text, sourceDeviceId: "web-dashboard", sourceDeviceName: "Web Dashboard" }) });
    document.getElementById("clipInput").value = "";
  };
  document.getElementById("handoffBtn").onclick = async () => {
    const url = document.getElementById("clipInput").value.trim();
    if (!url) return;
    await fetch("/v1/handoff", { method: "POST", headers: { "Content-Type": "application/json", ...authHeaders() }, body: JSON.stringify({ url, sourceDeviceId: "web-dashboard", sourceDeviceName: "Web Dashboard" }) });
    document.getElementById("clipInput").value = "";
  };
  async function uploadFiles(files) {
    for (const file of files) {
      await fetch("/v1/files", {
        method: "POST",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-Plover-Filename": encodeURIComponent(file.name),
          "X-Plover-Sender-Id": "web-dashboard",
          "X-Plover-Sender-Name": "Web Dashboard",
          ...authHeaders(),
        },
        body: file,
      });
    }
  }
  const dz = document.getElementById("dropzone");
  const fi = document.getElementById("fileInput");
  dz.onclick = () => fi.click();
  fi.onchange = () => { if (fi.files?.length) uploadFiles(fi.files); fi.value = ""; };
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("over"); };
  dz.ondragleave = () => dz.classList.remove("over");
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("over"); if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files); };
  function connect() {
    fetch("/v1/state", { headers: authHeaders() }).then(r => r.json()).then(s => { state = s; render(); });
    const es = new EventSource("/v1/events");
    es.addEventListener("state", e => { state = JSON.parse(e.data); render(); });
  }
  connect();
  setInterval(render, 1000);
</script>
</body>
</html>`;
}

export function createSyncHub(options = {}) {
  const host = options.host ?? process.env.PLOVER_SYNC_HOST ?? "0.0.0.0";
  const port = Number(options.port ?? process.env.PLOVER_SYNC_PORT ?? 47821);
  const token = options.token ?? process.env.PLOVER_SYNC_TOKEN ?? "";
  const stateFile =
    options.stateFile ??
    process.env.PLOVER_SYNC_STATE_FILE ??
    path.join(os.homedir(), ".plover", "sync-state.json");
  const dropsDir =
    options.dropsDir ??
    process.env.PLOVER_DROPS_DIR ??
    path.join(os.homedir(), ".plover", "drops");
  const nowFn = options.now ?? (() => Date.now());

  let state = createInitialState(nowFn());
  const latestThumbnails = new Map();
  const sseClients = new Set();
  const wsClients = new Set();

  if (stateFile && fs.existsSync(stateFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      if (parsed && parsed.version === 1) {
        state = { ...createInitialState(nowFn()), ...parsed };
      }
    } catch {
      // Ignore corrupt state file and start clean
    }
  }

  function persistState() {
    if (!stateFile) return;
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      const tmp = `${stateFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
      fs.renameSync(tmp, stateFile);
    } catch {
      // Non-fatal in prototype
    }
  }

  function snapshotWithPresence() {
    const now = nowFn();
    const devices = {};
    for (const [id, dev] of Object.entries(state.devices)) {
      devices[id] = {
        ...dev,
        online: now - (dev.lastSeen ?? 0) <= DEVICE_STALE_MS,
      };
    }
    return { ...state, devices };
  }

  function broadcastEvent(eventName, data) {
    const payload = JSON.stringify(data);
    const sseChunk = `event: ${eventName}\ndata: ${payload}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(sseChunk);
      } catch {
        sseClients.delete(res);
      }
    }
    const wsPayload = Buffer.from(JSON.stringify({ type: eventName, data }), "utf8");
    const frame = encodeWsFrame(0x1, wsPayload);
    for (const socket of wsClients) {
      try {
        socket.write(frame);
      } catch {
        wsClients.delete(socket);
      }
    }
  }

  function broadcastState() {
    broadcastEvent("state", snapshotWithPresence());
  }

  function reconcileExpiries() {
    const now = nowFn();
    let changed = false;
    if (state.focusActive && typeof state.endsAt === "number" && now >= state.endsAt) {
      state.focusActive = false;
      state.startedAt = null;
      state.endsAt = null;
      state.peeks = {};
      state.updatedBy = "sync-hub:timer";
      state.updatedAt = now;
      state.revision += 1;
      changed = true;
    }
    for (const [domain, until] of Object.entries(state.peeks)) {
      if (typeof until !== "number" || now >= until) {
        delete state.peeks[domain];
        state.updatedAt = now;
        state.revision += 1;
        changed = true;
      }
    }
    if (changed) {
      persistState();
      broadcastState();
    }
    return changed;
  }

  function applyPatch(patch) {
    const now = nowFn();
    if (typeof patch.focusActive === "boolean") {
      state.focusActive = patch.focusActive;
      if (!patch.focusActive) {
        state.startedAt = null;
        state.endsAt = null;
        state.peeks = {};
      }
    }
    if (patch.blockingMode === "all" || patch.blockingMode === "blocklist") {
      state.blockingMode = patch.blockingMode;
    }
    if ("startedAt" in patch && (typeof patch.startedAt === "number" || patch.startedAt === null)) {
      state.startedAt = patch.startedAt;
    }
    if ("endsAt" in patch && (typeof patch.endsAt === "number" || patch.endsAt === null)) {
      state.endsAt = patch.endsAt;
    }
    if ("taskTitle" in patch && (typeof patch.taskTitle === "string" || patch.taskTitle === null)) {
      state.taskTitle = patch.taskTitle;
    }
    if ("stepTitle" in patch && (typeof patch.stepTitle === "string" || patch.stepTitle === null)) {
      state.stepTitle = patch.stepTitle;
    }
    if (Array.isArray(patch.blockedDomains)) {
      const normalized = new Set();
      for (const d of patch.blockedDomains) {
        const clean = normalizeDomain(d);
        if (clean) normalized.add(clean);
      }
      state.blockedDomains = [...normalized];
    }
    if (Array.isArray(patch.allowlistedApps)) {
      state.allowlistedApps = [
        ...new Set(patch.allowlistedApps.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim())),
      ];
    }
    if (patch.peeks && typeof patch.peeks === "object" && !Array.isArray(patch.peeks)) {
      const nextPeeks = {};
      for (const [k, v] of Object.entries(patch.peeks)) {
        const clean = normalizeDomain(k);
        if (clean && typeof v === "number" && v > now) {
          nextPeeks[clean] = v;
        }
      }
      state.peeks = nextPeeks;
    }
    if (typeof patch.updatedBy === "string" && patch.updatedBy.trim()) {
      state.updatedBy = patch.updatedBy.trim();
    }
    state.updatedAt = now;
    state.revision += 1;
    persistState();
    broadcastState();
    return snapshotWithPresence();
  }

  function pushClipboard(body) {
    const now = nowFn();
    const text = typeof body.text === "string" ? body.text : "";
    if (!text.trim()) throw new Error("Empty clipboard text");
    if (text.length > 256_000) throw new Error("Clipboard text too large");
    const hash = crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
    if (state.clipboard && state.clipboard.hash === hash) {
      return state.clipboard;
    }
    const url = extractUrl(text);
    const clip = {
      id: crypto.randomUUID(),
      kind: url ? "url" : "text",
      text,
      url,
      hash,
      sourceDeviceId: typeof body.sourceDeviceId === "string" ? body.sourceDeviceId : "unknown",
      sourceDeviceName: typeof body.sourceDeviceName === "string" ? body.sourceDeviceName : "Device",
      createdAt: now,
    };
    state.clipboard = clip;
    state.recentClips = [clip, ...state.recentClips.filter((c) => c.hash !== hash)].slice(0, MAX_CLIPS);
    state.updatedAt = now;
    state.revision += 1;
    persistState();
    broadcastEvent("clipboard", clip);
    broadcastState();
    return clip;
  }

  function pushHandoff(body) {
    const now = nowFn();
    const url = extractUrl(body.url);
    if (!url) throw new Error("Invalid http(s) URL");
    const handoff = {
      id: crypto.randomUUID(),
      url,
      title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 200) : null,
      sourceDeviceId: typeof body.sourceDeviceId === "string" ? body.sourceDeviceId : "unknown",
      sourceDeviceName: typeof body.sourceDeviceName === "string" ? body.sourceDeviceName : "Device",
      targetDeviceId: typeof body.targetDeviceId === "string" && body.targetDeviceId.trim() ? body.targetDeviceId.trim() : null,
      createdAt: now,
    };
    state.handoffs = [handoff, ...state.handoffs].slice(0, MAX_HANDOFFS);
    state.updatedAt = now;
    state.revision += 1;
    persistState();
    broadcastEvent("handoff", handoff);
    broadcastState();
    return handoff;
  }

  function saveDrop(buffer, meta) {
    const now = nowFn();
    if (!buffer.length) throw new Error("Empty file");
    const id = crypto.randomUUID();
    const filename = sanitizeFilename(meta.filename);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const dir = path.join(dropsDir, id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buffer);

    const drop = {
      id,
      filename,
      mimeType: meta.mimeType || "application/octet-stream",
      sizeBytes: buffer.length,
      sha256,
      sourceDeviceId: meta.sourceDeviceId || "unknown",
      sourceDeviceName: meta.sourceDeviceName || "Device",
      targetDeviceId: meta.targetDeviceId || null,
      downloadPath: `/v1/files/${id}`,
      createdAt: now,
    };
    state.drops = [drop, ...state.drops];
    while (state.drops.length > MAX_DROPS) {
      const evicted = state.drops.pop();
      if (evicted) {
        fs.rmSync(path.join(dropsDir, evicted.id), { recursive: true, force: true });
      }
    }
    state.updatedAt = now;
    state.revision += 1;
    persistState();
    broadcastEvent("file", drop);
    broadcastState();
    return drop;
  }

  function upsertDevice(deviceId, body) {
    const now = nowFn();
    const prev = state.devices[deviceId] ?? {
      deviceId,
      name: deviceId,
      platform: "macos",
      online: true,
      lastSeen: now,
      shieldActive: false,
      blockingCapability: null,
      screenContext: null,
    };
    const next = {
      ...prev,
      deviceId,
      name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : prev.name,
      platform: ["macos", "ipados", "ios", "windows", "chrome"].includes(body.platform)
        ? body.platform
        : prev.platform,
      online: true,
      lastSeen: now,
      shieldActive: typeof body.shieldActive === "boolean" ? body.shieldActive : prev.shieldActive,
      blockingCapability:
        typeof body.blockingCapability === "string" ? body.blockingCapability : prev.blockingCapability,
      screenContext:
        body.screenContext && typeof body.screenContext === "object"
          ? {
              app: body.screenContext.app ?? null,
              title: body.screenContext.title ?? null,
              urlHost: body.screenContext.urlHost ?? null,
              ocrSnippet:
                typeof body.screenContext.ocrSnippet === "string"
                  ? body.screenContext.ocrSnippet.slice(0, 800)
                  : null,
              summary:
                typeof body.screenContext.summary === "string"
                  ? body.screenContext.summary.slice(0, 500)
                  : null,
              source: body.screenContext.source ?? null,
              confidence:
                typeof body.screenContext.confidence === "number" ? body.screenContext.confidence : null,
              capturedAt:
                typeof body.screenContext.capturedAt === "number" ? body.screenContext.capturedAt : now,
            }
          : prev.screenContext,
    };
    if (typeof body.thumbnailBase64 === "string" && body.thumbnailBase64.length < 1_500_000) {
      latestThumbnails.set(deviceId, {
        mimeType: body.thumbnailMimeType || "image/jpeg",
        base64: body.thumbnailBase64,
        capturedAt: now,
      });
    }
    const meaningfulChange =
      prev.shieldActive !== next.shieldActive ||
      prev.name !== next.name ||
      JSON.stringify(prev.screenContext) !== JSON.stringify(next.screenContext) ||
      !state.devices[deviceId];
    state.devices[deviceId] = next;
    if (meaningfulChange) {
      state.revision += 1;
      state.updatedAt = now;
      persistState();
      broadcastState();
    }
    return next;
  }

  function isAuthorized(req, url) {
    if (!token) return true;
    const header = req.headers.authorization || "";
    if (header === `Bearer ${token}`) return true;
    if (url.searchParams.get("token") === token) return true;
    return false;
  }

  function readRawBody(req, limitBytes) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      req.on("data", (chunk) => {
        total += chunk.length;
        if (total > limitBytes) {
          reject(new Error("Payload too large"));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => resolve(Buffer.concat(chunks)));
      req.on("error", reject);
    });
  }

  async function readJsonBody(req) {
    const buf = await readRawBody(req, MAX_JSON_BYTES);
    if (!buf.length) return {};
    try {
      return JSON.parse(buf.toString("utf8"));
    } catch {
      throw new Error("Invalid JSON");
    }
  }

  function sendJson(res, status, data) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-Plover-Filename, X-Plover-Sender-Id, X-Plover-Sender-Name, X-Plover-Target-Id",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    });
    res.end(JSON.stringify(data));
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, X-Plover-Filename, X-Plover-Sender-Id, X-Plover-Sender-Name, X-Plover-Target-Id",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      });
      res.end();
      return;
    }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderDashboardHtml(Boolean(token)));
      return;
    }

    if (req.method === "GET" && url.pathname === "/v1/health") {
      reconcileExpiries();
      sendJson(res, 200, {
        ok: true,
        revision: state.revision,
        clients: sseClients.size + wsClients.size,
        devices: Object.keys(state.devices).length,
        drops: state.drops.length,
        clips: state.recentClips.length,
      });
      return;
    }

    if (!isAuthorized(req, url)) {
      sendJson(res, 401, { error: "Unauthorized" });
      return;
    }

    reconcileExpiries();

    if (req.method === "GET" && url.pathname === "/v1/state") {
      sendJson(res, 200, snapshotWithPresence());
      return;
    }

    if (req.method === "PATCH" && url.pathname === "/v1/state") {
      try {
        const patch = await readJsonBody(req);
        sendJson(res, 200, applyPatch(patch));
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/v1/clipboard") {
      try {
        const body = await readJsonBody(req);
        const clip = pushClipboard(body);
        sendJson(res, 200, { ok: true, clipboard: clip });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/v1/handoff") {
      try {
        const body = await readJsonBody(req);
        const handoff = pushHandoff(body);
        sendJson(res, 200, { ok: true, handoff });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/v1/files") {
      try {
        const raw = await readRawBody(req, MAX_FILE_BYTES);
        const rawName = req.headers["x-plover-filename"] || url.searchParams.get("filename") || "file.bin";
        let decodedName = String(rawName);
        try {
          decodedName = decodeURIComponent(decodedName);
        } catch {
          // keep raw
        }
        const rawSenderName = req.headers["x-plover-sender-name"] || url.searchParams.get("senderName") || "Device";
        let decodedSenderName = String(rawSenderName);
        try {
          decodedSenderName = decodeURIComponent(decodedSenderName);
        } catch {
          // keep raw
        }
        const drop = saveDrop(raw, {
          filename: decodedName,
          mimeType: req.headers["content-type"] || "application/octet-stream",
          sourceDeviceId: req.headers["x-plover-sender-id"] || url.searchParams.get("senderId") || "unknown",
          sourceDeviceName: decodedSenderName,
          targetDeviceId: req.headers["x-plover-target-id"] || url.searchParams.get("targetId") || null,
        });
        sendJson(res, 200, { ok: true, drop });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    const fileMatch = url.pathname.match(/^\/v1\/files\/([^/]+)$/);
    if (fileMatch) {
      const id = decodeURIComponent(fileMatch[1]);
      const drop = state.drops.find((d) => d.id === id);
      if (!drop) {
        sendJson(res, 404, { error: "File not found" });
        return;
      }
      const filePath = path.join(dropsDir, drop.id, drop.filename);
      if (req.method === "GET") {
        if (!fs.existsSync(filePath)) {
          sendJson(res, 404, { error: "File missing on disk" });
          return;
        }
        res.writeHead(200, {
          "Content-Type": drop.mimeType || "application/octet-stream",
          "Content-Disposition": `attachment; filename="${drop.filename.replace(/"/g, "")}"`,
          "Content-Length": String(drop.sizeBytes),
          "Access-Control-Allow-Origin": "*",
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
      if (req.method === "DELETE") {
        state.drops = state.drops.filter((d) => d.id !== id);
        fs.rmSync(path.join(dropsDir, id), { recursive: true, force: true });
        state.revision += 1;
        state.updatedAt = nowFn();
        persistState();
        broadcastState();
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    if (req.method === "GET" && url.pathname === "/v1/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });
      res.write(`event: state\ndata: ${JSON.stringify(snapshotWithPresence())}\n\n`);
      sseClients.add(res);
      req.on("close", () => sseClients.delete(res));
      return;
    }

    const heartbeatMatch = url.pathname.match(/^\/v1\/devices\/([^/]+)\/heartbeat$/);
    if (req.method === "POST" && heartbeatMatch) {
      const deviceId = decodeURIComponent(heartbeatMatch[1]);
      try {
        const body = await readJsonBody(req);
        const device = upsertDevice(deviceId, body);
        sendJson(res, 200, { ok: true, device, state: snapshotWithPresence() });
      } catch (err) {
        sendJson(res, 400, { error: err.message });
      }
      return;
    }

    const thumbMatch = url.pathname.match(/^\/v1\/devices\/([^/]+)\/thumbnail$/);
    if (req.method === "GET" && thumbMatch) {
      const deviceId = decodeURIComponent(thumbMatch[1]);
      const thumb = latestThumbnails.get(deviceId);
      if (!thumb) {
        sendJson(res, 404, { error: "No thumbnail" });
        return;
      }
      sendJson(res, 200, thumb);
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  });

  server.on("upgrade", (req, socket) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname !== "/v1/ws" || !isAuthorized(req, url)) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }
    const key = req.headers["sec-websocket-key"];
    if (!key) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }
    const accept = crypto.createHash("sha1").update(key + WS_MAGIC_GUID).digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n",
      ].join("\r\n"),
    );

    wsClients.add(socket);
    const initial = Buffer.from(
      JSON.stringify({ type: "state", data: snapshotWithPresence() }),
      "utf8",
    );
    socket.write(encodeWsFrame(0x1, initial));

    let rx = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      rx = Buffer.concat([rx, chunk]);
      const { frames, remaining } = parseWsFrames(rx);
      rx = remaining;
      for (const frame of frames) {
        if (frame.opcode === 0x8) {
          wsClients.delete(socket);
          socket.end(encodeWsFrame(0x8, Buffer.alloc(0)));
          return;
        }
        if (frame.opcode === 0x9) {
          socket.write(encodeWsFrame(0xa, frame.payload));
          continue;
        }
        if (frame.opcode === 0x1) {
          try {
            const msg = JSON.parse(frame.payload.toString("utf8"));
            if (msg.type === "ping") {
              socket.write(encodeWsFrame(0x1, Buffer.from(JSON.stringify({ type: "pong" }))));
            } else if (msg.type === "patch" && msg.data) {
              applyPatch(msg.data);
            } else if (msg.type === "clipboard" && msg.data) {
              pushClipboard(msg.data);
            } else if (msg.type === "handoff" && msg.data) {
              pushHandoff(msg.data);
            } else if (msg.type === "heartbeat" && msg.deviceId && msg.data) {
              upsertDevice(msg.deviceId, msg.data);
            }
          } catch {
            // Ignore malformed client frame
          }
        }
      }
    });
    socket.on("close", () => wsClients.delete(socket));
    socket.on("error", () => wsClients.delete(socket));
  });

  const tickInterval = setInterval(() => {
    reconcileExpiries();
    for (const res of sseClients) {
      try {
        res.write(": keepalive\n\n");
      } catch {
        sseClients.delete(res);
      }
    }
  }, 5_000);
  tickInterval.unref();

  return {
    server,
    applyPatch,
    pushClipboard,
    pushHandoff,
    saveDrop,
    reconcileExpiries,
    getState: snapshotWithPresence,
    async start() {
      await new Promise((resolve) => server.listen(port, host, resolve));
      const addr = server.address();
      return { host, port: typeof addr === "object" && addr ? addr.port : port };
    },
    async stop() {
      clearInterval(tickInterval);
      for (const res of sseClients) res.end();
      sseClients.clear();
      for (const sock of wsClients) sock.destroy();
      wsClients.clear();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const hub = createSyncHub();
  hub.start().then(({ host, port }) => {
    console.log(`[plover-sync-hub] listening on http://${host}:${port}`);
  });
}
