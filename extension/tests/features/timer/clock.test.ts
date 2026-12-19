import { describe, expect, it } from "vitest";
import { formatClock } from "@/features/timer/clock";

describe("formatClock", () => {
  it("pads minutes and seconds to two digits", () => {
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(9)).toBe("00:09");
    expect(formatClock(65)).toBe("01:05");
  });

  it("keeps counting minutes past an hour", () => {
    expect(formatClock(25 * 60)).toBe("25:00");
    expect(formatClock(100 * 60 + 1)).toBe("100:01");
  });
});
