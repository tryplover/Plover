import { describe, expect, it } from "vitest";
import {
  activePeeks,
  isPeekMinutes,
  nextPeekEnd,
  peekDomainsFor,
  withoutPeeked,
} from "@/features/blocking/peeks";

describe("isPeekMinutes", () => {
  it("accepts whole minutes from 1 to 15", () => {
    expect(isPeekMinutes(1)).toBe(true);
    expect(isPeekMinutes(5)).toBe(true);
    expect(isPeekMinutes(15)).toBe(true);
  });

  it("rejects anything else", () => {
    for (const minutes of [0, 16, -1, 2.5, NaN, Infinity, "5", null, undefined])
      expect(isPeekMinutes(minutes)).toBe(false);
  });
});

describe("activePeeks", () => {
  it("keeps only peeks that end after now", () => {
    expect(
      activePeeks({ "a.com": 100, "b.com": 200, "c.com": 150 }, 150),
    ).toEqual({ "b.com": 200 });
  });

  it("returns an empty record for no peeks", () => {
    expect(activePeeks({}, 0)).toEqual({});
  });
});

describe("nextPeekEnd", () => {
  it("is the earliest end", () => {
    expect(nextPeekEnd({ "a.com": 300, "b.com": 200 })).toBe(200);
  });

  it("is null with no peeks", () => {
    expect(nextPeekEnd({})).toBeNull();
  });
});

describe("peekDomainsFor", () => {
  it("returns every blocklist entry that covers the host", () => {
    expect(
      peekDomainsFor("news.Example.com", [
        "example.com",
        "www.news.example.com",
        "reddit.com",
      ]),
    ).toEqual(["example.com", "news.example.com"]);
  });

  it("is empty when the host is not blocked", () => {
    expect(peekDomainsFor("notexample.com", ["example.com"])).toEqual([]);
  });
});

describe("withoutPeeked", () => {
  it("drops peeked domains from the cleaned blocklist", () => {
    expect(
      withoutPeeked(
        ["WWW.youtube.com", "reddit.com", "junk entry"],
        ["youtube.com"],
      ),
    ).toEqual(["reddit.com"]);
  });
});
