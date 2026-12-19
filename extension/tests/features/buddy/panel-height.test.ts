import { describe, expect, it } from "vitest";
import { panelScale } from "@/features/buddy/panel-height";

describe("panelScale", () => {
  it("is 1 when the content fits", () => {
    expect(panelScale(300, 1000, 130, 16)).toBe(1);
    expect(panelScale(854, 1000, 130, 16)).toBe(1);
  });

  it("shrinks to the space beside the buddy", () => {
    expect(panelScale(800, 546, 130, 16)).toBe(0.5);
    expect(panelScale(500, 646, 100, 16)).toBe(1);
    expect(panelScale(600, 616, 100, 16)).toBeCloseTo(500 / 600);
  });

  it("never goes below 0.5", () => {
    expect(panelScale(500, 200, 130, 16)).toBe(0.5);
  });
});
