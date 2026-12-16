import { describe, expect, it } from "vitest";
import {
  droppedPath,
  currentTabDomain,
  isBlockedUrl,
  normalizeDomain,
  siteFromInput,
  suggestedSites,
} from "@/features/blocking/domains";

describe("normalizeDomain", () => {
  it.each([
    ["https://www.YouTube.com/watch?v=1", "youtube.com"],
    ["youtube.com/", "youtube.com"],
    [" reddit.com ", "reddit.com"],
    ["m.x.com", "m.x.com"],
    ["youtube.com.", "youtube.com"],
    ["https://example.xn--p1ai/", "example.xn--p1ai"],
  ])("normalises %s", (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each(["", "not a site", "localhost", "mailto:a@b.com", "a@b.com"])(
    "rejects %j",
    (input) => {
      expect(normalizeDomain(input)).toBeNull();
    },
  );
});

describe("isBlockedUrl", () => {
  it("matches absolute DNS names without matching unrelated suffixes", () => {
    expect(isBlockedUrl("https://m.example.com./", ["example.com"])).toBe(true);
    expect(isBlockedUrl("https://notexample.com./", ["example.com"])).toBe(
      false,
    );
  });
  it("matches the domain and its subdomains", () => {
    expect(isBlockedUrl("https://music.youtube.com/x", ["youtube.com"])).toBe(
      true,
    );
    expect(isBlockedUrl("https://youtube.com/", ["youtube.com"])).toBe(true);
  });

  it("normalises stored entries", () => {
    expect(isBlockedUrl("https://x.com/", ["WWW.X.com"])).toBe(true);
    expect(isBlockedUrl("https://x.com/", ["junk entry"])).toBe(false);
  });

  it("does not match look-alike domains", () => {
    expect(isBlockedUrl("https://notyoutube.com", ["youtube.com"])).toBe(false);
  });

  it("ignores non-web and malformed URLs", () => {
    expect(isBlockedUrl("chrome://newtab", ["newtab"])).toBe(false);
    expect(isBlockedUrl("garbage", ["youtube.com"])).toBe(false);
  });
});

describe("siteFromInput", () => {
  it("only expands explicitly defined shorthands", () => {
    expect(siteFromInput("constructor")).toBe("constructor.com");
    expect(siteFromInput("__proto__")).toBeNull();
  });
  it.each([
    ["youtube", "youtube.com"],
    ["  YouTube ", "youtube.com"],
    ["reddit", "reddit.com"],
    ["yt", "youtube.com"],
    ["fb", "facebook.com"],
    ["ig", "instagram.com"],
    ["insta", "instagram.com"],
    ["x", "x.com"],
    ["youtube.com", "youtube.com"],
    ["https://www.linkedin.com/feed", "linkedin.com"],
    ["news.ycombinator.com", "news.ycombinator.com"],
  ])("%s -> %s", (input, expected) => {
    expect(siteFromInput(input)).toBe(expected);
  });

  it.each(["", "not a site", "a@b.com", "-bad-", "localhost:3000"])(
    "rejects %j",
    (input) => {
      expect(siteFromInput(input)).toBeNull();
    },
  );
});

describe("droppedPath", () => {
  it.each([
    ["github.com/tryplover/issues?q=1", true],
    ["https://www.youtube.com/watch?v=1", true],
    ["example.com?x=1", true],
    ["example.com#top", true],
    ["https://example.com/a", true],
    ["github.com", false],
    ["github.com/", false],
    ["https://github.com/", false],
    ["youtube", false],
  ])("%s -> %s", (input, expected) => {
    expect(droppedPath(input)).toBe(expected);
  });
});

describe("suggestedSites", () => {
  it("returns the starter list when nothing is blocked", () => {
    expect(suggestedSites([])).toEqual([
      "youtube.com",
      "reddit.com",
      "x.com",
      "instagram.com",
      "tiktok.com",
      "facebook.com",
    ]);
  });

  it("leaves out sites already listed, in any spelling", () => {
    expect(suggestedSites(["https://www.YouTube.com/", "x.com"])).toEqual([
      "reddit.com",
      "instagram.com",
      "tiktok.com",
      "facebook.com",
    ]);
  });

  it("leaves out a site covered by a listed parent domain", () => {
    expect(suggestedSites(["www.instagram.com"])).not.toContain(
      "instagram.com",
    );
  });
});

describe("currentTabDomain", () => {
  it.each([
    ["https://www.reddit.com/r/all", "reddit.com"],
    ["http://news.ycombinator.com/item?id=1", "news.ycombinator.com"],
  ])("%s -> %s", (url, expected) => {
    expect(currentTabDomain(url, [])).toBe(expected);
  });

  it.each([
    "chrome://extensions",
    "chrome-extension://abc/popup.html",
    "about:blank",
    "https://localhost:3000/",
    "https://192.168.0.1/",
    "garbage",
    undefined,
  ])("is null for %s", (url) => {
    expect(currentTabDomain(url, [])).toBeNull();
  });

  it("is null when the site is already blocked", () => {
    expect(
      currentTabDomain("https://music.youtube.com/", ["youtube.com"]),
    ).toBe(null);
    expect(
      currentTabDomain("https://youtube.com/", ["youtube.com"]),
    ).toBeNull();
  });
});
