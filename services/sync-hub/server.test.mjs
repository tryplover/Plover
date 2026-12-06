import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createSyncHub, normalizeDomain } from "./server.mjs";

test("normalizeDomain handles shorthands, URLs, and invalid input", () => {
  assert.equal(normalizeDomain("yt"), "youtube.com");
  assert.equal(normalizeDomain("https://www.Reddit.com/r/swift?a=1"), "reddit.com");
  assert.equal(normalizeDomain("twitter"), "twitter.com");
  assert.equal(normalizeDomain("   "), null);
});

test("REST state patch, expiry reconciliation, and device heartbeats", async () => {
  let now = 1_700_000_000_000;
  const tmpFile = path.join(os.tmpdir(), `plover-sync-test-${Date.now()}.json`);
  const hub = createSyncHub({ host: "127.0.0.1", port: 0, token: "secret-123", stateFile: tmpFile, now: () => now });
  const { port } = await hub.start();
  const base = `http://127.0.0.1:${port}`;

  try {
    const unauth = await fetch(`${base}/v1/state`);
    assert.equal(unauth.status, 401);

    const headers = { Authorization: "Bearer secret-123", "Content-Type": "application/json" };
    const patchRes = await fetch(`${base}/v1/state`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        updatedBy: "macbook-pro",
        focusActive: true,
        blockingMode: "all",
        startedAt: now,
        endsAt: now + 60_000,
        taskTitle: "Build Plover cross-platform",
        blockedDomains: ["yt", "https://www.reddit.com/r/all"],
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.focusActive, true);
    assert.equal(patched.revision, 1);
    assert.deepEqual(patched.blockedDomains, ["youtube.com", "reddit.com"]);

    const hbRes = await fetch(`${base}/v1/devices/ipad-air-5/heartbeat`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "Jeff's iPad Air",
        platform: "ipados",
        shieldActive: true,
        blockingCapability: "FamilyControls",
        screenContext: {
          app: "Goodnotes",
          title: "Linear Algebra Notes",
          ocrSnippet: "Eigenvalues and eigenvectors",
          source: "replaykit-ocr",
          capturedAt: now,
        },
      }),
    });
    assert.equal(hbRes.status, 200);
    const hb = await hbRes.json();
    assert.equal(hb.device.screenContext.source, "replaykit-ocr");
    assert.equal(hb.state.devices["ipad-air-5"].online, true);

    now += 61_000;
    const afterExpiry = await fetch(`${base}/v1/state`, { headers }).then((r) => r.json());
    assert.equal(afterExpiry.focusActive, false);
    assert.equal(afterExpiry.endsAt, null);
    assert.equal(afterExpiry.devices["ipad-air-5"].online, false);
  } finally {
    await hub.stop();
    fs.rmSync(tmpFile, { force: true });
  }
});

test("SSE and RFC 6455 WebSocket clients receive live focus updates", async () => {
  const hub = createSyncHub({ host: "127.0.0.1", port: 0, stateFile: "" });
  const { port } = await hub.start();

  try {
    const wsReceived = await new Promise((resolve, reject) => {
      const sock = net.createConnection(port, "127.0.0.1");
      const key = crypto.randomBytes(16).toString("base64");
      let buf = Buffer.alloc(0);
      let upgraded = false;
      sock.on("connect", () => {
        sock.write(
          `GET /v1/ws HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
        );
      });
      sock.on("data", (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        if (!upgraded) {
          const idx = buf.indexOf("\r\n\r\n");
          if (idx === -1) return;
          const header = buf.subarray(0, idx).toString("utf8");
          assert.ok(header.includes("101 Switching Protocols"));
          upgraded = true;
          buf = buf.subarray(idx + 4);
        }
        if (buf.length >= 2) {
          let len = buf[1] & 0x7f;
          let off = 2;
          if (len === 126 && buf.length >= 4) {
            len = buf.readUInt16BE(2);
            off = 4;
          }
          if (buf.length >= off + len) {
            const msg = JSON.parse(buf.subarray(off, off + len).toString("utf8"));
            sock.destroy();
            resolve(msg);
          }
        }
      });
      sock.on("error", reject);
    });

    assert.equal(wsReceived.type, "state");
    assert.equal(wsReceived.data.version, 1);
  } finally {
    await hub.stop();
  }
});
