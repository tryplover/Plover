import { describe, expect, it } from "vitest";
import type { Command } from "@/shared/messages";
import {
  CONTENT_SCRIPT_COMMANDS,
  commandAllowedFrom,
  isExtensionPageSender,
} from "@/worker/sender";

const ID = "abcdefghijklmnopabcdefghijklmnop";
const OTHER_ID = "ponmlkjihgfedcbaponmlkjihgfedcba";
const BASE = `chrome-extension://${ID}/`;
const TAB = { id: 7 };

const popup = { id: ID, url: `${BASE}popup.html` };
const options = { id: ID, url: `${BASE}options.html` };
const panel = { id: ID, url: `${BASE}panel.html`, tab: TAB };
const blocked = { id: ID, url: `${BASE}blocked.html`, tab: TAB };
const contentScript = { id: ID, url: "https://example.com/news", tab: TAB };

describe("isExtensionPageSender", () => {
  it("accepts popup, options, blocked and the in-page panel", () => {
    expect(isExtensionPageSender(popup, ID, BASE)).toBe(true);
    expect(isExtensionPageSender(options, ID, BASE)).toBe(true);
    expect(isExtensionPageSender(panel, ID, BASE)).toBe(true);
    expect(isExtensionPageSender(blocked, ID, BASE)).toBe(true);
  });

  it("refuses a content script on a web page", () => {
    expect(isExtensionPageSender(contentScript, ID, BASE)).toBe(false);
  });

  it("refuses another extension's pages", () => {
    const foreign = {
      id: OTHER_ID,
      url: `chrome-extension://${OTHER_ID}/x.html`,
    };
    expect(isExtensionPageSender(foreign, ID, BASE)).toBe(false);
  });

  it("refuses a sender with no url or no id", () => {
    expect(isExtensionPageSender({ id: ID }, ID, BASE)).toBe(false);
    expect(isExtensionPageSender({ url: `${BASE}popup.html` }, ID, BASE)).toBe(
      false,
    );
  });
});

describe("commandAllowedFrom", () => {
  const cmdsOnlyForPages: Command[] = [
    { type: "stopwatch/start" },
    { type: "stopwatch/stop" },
    { type: "task/delete", taskId: "t1" },
    { type: "stats/clear" },
    { type: "focus/set", on: false },
    { type: "unlock/start", goal: { kind: "endFocus" } },
    { type: "unlock/answer", text: "42" },
    { type: "unlock/cancel" },
  ];

  it("lets extension pages send any command", () => {
    for (const sender of [popup, options, panel, blocked]) {
      for (const cmd of cmdsOnlyForPages) {
        expect(commandAllowedFrom(cmd, sender, ID, BASE)).toBe(true);
      }
    }
  });

  it("lets a content script send each allowed command", () => {
    expect(CONTENT_SCRIPT_COMMANDS).toEqual([
      "buddy/dragHintSeen",
      "task/startRecent",
      "timer/pause",
      "timer/resume",
    ]);
    for (const type of CONTENT_SCRIPT_COMMANDS) {
      const cmd = { type } as Command;
      expect(commandAllowedFrom(cmd, contentScript, ID, BASE)).toBe(true);
    }
  });

  it("refuses a content script any command outside the allowlist", () => {
    for (const cmd of cmdsOnlyForPages) {
      expect(commandAllowedFrom(cmd, contentScript, ID, BASE)).toBe(false);
    }
  });

  it("refuses a sender with the wrong extension id", () => {
    const foreign = { id: OTHER_ID, url: "https://example.com/", tab: TAB };
    expect(commandAllowedFrom({ type: "timer/pause" }, foreign, ID, BASE)).toBe(
      false,
    );
  });

  it("refuses a sender with no url, even for an allowed command", () => {
    expect(
      commandAllowedFrom({ type: "timer/pause" }, { id: ID }, ID, BASE),
    ).toBe(false);
  });
});
