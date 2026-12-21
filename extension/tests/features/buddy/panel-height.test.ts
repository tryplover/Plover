import { describe, expect, it } from "vitest";
import { panelScale, panelSpace } from "@/features/buddy/panel-height";

describe("panelSpace", () => {
  it("is the window height left beside the player, never negative", () => {
    expect(panelSpace(720, 104, 16)).toBe(600);
    expect(panelSpace(100, 130, 16)).toBe(0);
  });
});

describe("panelScale", () => {
  it("is 1 when the content fits", () => {
    expect(panelScale(300, 854)).toBe(1);
    expect(panelScale(854, 854)).toBe(1);
  });

  it("shrinks to the space beside the buddy", () => {
    expect(panelScale(800, 400)).toBe(0.5);
    expect(panelScale(600, 500)).toBeCloseTo(500 / 600);
  });

  it("keeps shrinking so a very short window still shows the whole panel", () => {
    expect(panelScale(544, 104)).toBeCloseTo(104 / 544);
  });

  it("is 0 when there is no space beside the buddy", () => {
    expect(panelScale(544, 0)).toBe(0);
  });
});
