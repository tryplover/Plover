import { describe, expect, it } from "vitest";
import {
  blockedDestination,
  redirectedFromTab,
  blockedPageFor,
  buildRules,
  unlockPagePath,
  wantsToEndFocus,
} from "@/features/blocking/rules";

const PAGE = "chrome-extension://abc/blocked.html";

describe("buildRules", () => {
  it("builds one main-frame redirect rule per domain with ids 1..n", () => {
    expect(
      buildRules(["youtube.com", "reddit.com"], ["<all_urls>"], PAGE),
    ).toEqual([
      {
        id: 1,
        priority: 1,
        action: {
          type: "redirect",
          redirect: { regexSubstitution: `${PAGE}#\\0` },
        },
        condition: {
          regexFilter: "^https?://.*$",
          requestDomains: ["youtube.com"],
          resourceTypes: ["main_frame"],
        },
      },
      {
        id: 2,
        priority: 1,
        action: {
          type: "redirect",
          redirect: { regexSubstitution: `${PAGE}#\\0` },
        },
        condition: {
          regexFilter: "^https?://.*$",
          requestDomains: ["reddit.com"],
          resourceTypes: ["main_frame"],
        },
      },
    ]);
  });

  it("normalises entries and drops invalid ones", () => {
    const rules = buildRules(
      ["WWW.X.com", "junk entry", "reddit.com"],
      [],
      PAGE,
    );
    expect(
      rules.map((rule) => [rule.id, rule.condition.requestDomains]),
    ).toEqual([
      [1, ["x.com"]],
      [2, ["reddit.com"]],
    ]);
  });

  it("leaves peeked domains out and numbers the rest from 1", () => {
    const rules = buildRules(
      ["youtube.com", "reddit.com", "x.com"],
      ["<all_urls>"],
      PAGE,
      ["youtube.com"],
    );
    expect(
      rules.map((rule) => [rule.id, rule.condition.requestDomains]),
    ).toEqual([
      [1, ["reddit.com"]],
      [2, ["x.com"]],
    ]);
  });

  it("returns no rules for an empty blocklist", () => {
    expect(buildRules([], [], PAGE)).toEqual([]);
  });

  it("uses a plain block when no host access is granted", () => {
    const rules = buildRules(["youtube.com", "reddit.com"], [], PAGE);
    expect(rules.map((rule) => rule.action)).toEqual([
      { type: "block" },
      { type: "block" },
    ]);
    expect(rules.map((rule) => rule.id)).toEqual([1, 2]);
  });

  it("chooses redirect or block per domain", () => {
    const rules = buildRules(
      ["youtube.com", "reddit.com"],
      ["*://*.youtube.com/*"],
      PAGE,
    );
    expect(rules.map((rule) => rule.action.type)).toEqual([
      "redirect",
      "block",
    ]);
  });
});

describe("blocked page destination", () => {
  it("carries the original URL in the hash", () => {
    expect(blockedPageFor(PAGE, "https://x.com/a?b=1")).toBe(
      `${PAGE}#https://x.com/a?b=1`,
    );
  });

  it("reads back only http(s) URLs", () => {
    expect(blockedDestination("#https://news.example.com/docs/page?x=1")).toBe(
      "https://news.example.com/docs/page?x=1",
    );
    expect(blockedDestination("#http://a.com/#frag")).toBe(
      "http://a.com/#frag",
    );
    expect(blockedDestination("#javascript:alert(1)")).toBeNull();
    expect(blockedDestination("#chrome://settings")).toBeNull();
    expect(blockedDestination("")).toBeNull();
  });

  it("marks a tab that Plover redirected while it was open", () => {
    const page = blockedPageFor(PAGE, "https://x.com/a?b=1", true);
    expect(page).toBe(`${PAGE}#from=tab&https://x.com/a?b=1`);
    const hash = page.slice(PAGE.length);
    expect(blockedDestination(hash)).toBe("https://x.com/a?b=1");
    expect(redirectedFromTab(hash)).toBe(true);
    expect(redirectedFromTab("#https://x.com/a?b=1")).toBe(false);
    expect(redirectedFromTab("#from=tab&javascript:alert(1)")).toBe(true);
    expect(blockedDestination("#from=tab&javascript:alert(1)")).toBeNull();
  });
});

describe("the end-focus page", () => {
  it("asks to end focus without naming a site", () => {
    const hash = new URL(unlockPagePath(), PAGE).hash;
    expect(wantsToEndFocus(hash)).toBe(true);
    expect(blockedDestination(hash)).toBeNull();
    expect(wantsToEndFocus("#https://x.com/unlock")).toBe(false);
  });
});
