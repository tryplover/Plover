import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/shared/storage";
import {
  isBuddyVisible,
  nearestCorner,
  showDragHint,
} from "@/features/buddy/visibility";

describe("isBuddyVisible", () => {
  it("is false for non-web urls and missing urls", () => {
    expect(isBuddyVisible("chrome://newtab", DEFAULT_SETTINGS)).toBe(false);
    expect(isBuddyVisible(undefined, DEFAULT_SETTINGS)).toBe(false);
    expect(isBuddyVisible("file:///x", DEFAULT_SETTINGS)).toBe(false);
    expect(isBuddyVisible("not a url", DEFAULT_SETTINGS)).toBe(false);
  });

  it("is true for ordinary web pages", () => {
    expect(isBuddyVisible("https://example.com/a", DEFAULT_SETTINGS)).toBe(
      true,
    );
  });

  it("hides on hidden sites including subdomains", () => {
    const settings = { ...DEFAULT_SETTINGS, hiddenSites: ["figma.com"] };
    expect(isBuddyVisible("https://www.figma.com/file/1", settings)).toBe(
      false,
    );
    expect(isBuddyVisible("https://figma.com", settings)).toBe(false);
    expect(isBuddyVisible("https://notfigma.com", settings)).toBe(true);
  });

  it("hides everywhere when set", () => {
    const settings = { ...DEFAULT_SETTINGS, hideEverywhere: true };
    expect(isBuddyVisible("https://example.com", settings)).toBe(false);
  });
});

describe("nearestCorner", () => {
  it("picks the closest corner", () => {
    expect(nearestCorner(10, 10, 1000, 800)).toBe("top-left");
    expect(nearestCorner(990, 790, 1000, 800)).toBe("bottom-right");
    expect(nearestCorner(990, 10, 1000, 800)).toBe("top-right");
    expect(nearestCorner(10, 790, 1000, 800)).toBe("bottom-left");
  });
});

describe("showDragHint", () => {
  it("shows on the first open", () => {
    expect(showDragHint(true, false, false)).toBe(true);
  });
  it("stays while that open lasts, after the flag is stored", () => {
    expect(showDragHint(true, true, true)).toBe(true);
  });
  it("is hidden on a later open", () => {
    expect(showDragHint(true, true, false)).toBe(false);
  });
  it("is hidden while the panel is closed", () => {
    expect(showDragHint(false, false, false)).toBe(false);
  });
});
