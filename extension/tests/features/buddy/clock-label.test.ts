import { describe, expect, it } from "vitest";
import { clockLabel } from "@/features/buddy/clock-label";

describe("clockLabel", () => {
  it("rounds minutes up for a focus block", () => {
    expect(clockLabel("work", 11 * 60 + 1, false)).toBe("Focus · 12 min left");
  });
  it("names breaks", () => {
    expect(clockLabel("shortBreak", 300, false)).toBe("Break · 5 min left");
    expect(clockLabel("longBreak", 300, false)).toBe("Break · 5 min left");
  });
  it("shows seconds under a minute", () => {
    expect(clockLabel("work", 42, false)).toBe("Focus · 42s left");
  });
  it("marks paused", () => {
    expect(clockLabel("work", 600, true)).toBe("Focus · 10 min left · paused");
  });
});
