import { describe, expect, it } from "vitest";
import { blockingSummary } from "@/features/blocking/summary";

describe("blockingSummary", () => {
  it("lists one or two sites", () => {
    expect(blockingSummary(["youtube.com"])).toBe("Blocking youtube.com");
    expect(blockingSummary(["youtube.com", "reddit.com"])).toBe(
      "Blocking youtube.com, reddit.com",
    );
  });
  it("counts more than two", () => {
    expect(blockingSummary(["a.com", "b.com", "c.com"])).toBe(
      "Blocking 3 sites",
    );
  });
});
