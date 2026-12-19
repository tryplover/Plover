import { describe, expect, it } from "vitest";
import { clampInput, SETTING_RANGES } from "@/shared/number-input";

describe("clampInput", () => {
  it("keeps a value in range", () => {
    expect(clampInput("25", 1, 90)).toBe(25);
  });
  it("falls back to the minimum when empty, zero or not a number", () => {
    expect(clampInput("", 1, 90)).toBe(1);
    expect(clampInput("  ", 1, 90)).toBe(1);
    expect(clampInput("0", 1, 90)).toBe(1);
    expect(clampInput("-4", 1, 90)).toBe(1);
    expect(clampInput("abc", 1, 90)).toBe(1);
  });
  it("caps at the maximum and drops decimals", () => {
    expect(clampInput("500", 1, 90)).toBe(90);
    expect(clampInput("7.9", 1, 90)).toBe(7);
  });
});

describe("SETTING_RANGES", () => {
  it("holds the settings page ranges", () => {
    expect(SETTING_RANGES).toEqual({
      workMinutes: { min: 5, max: 90 },
      shortBreakMinutes: { min: 1, max: 30 },
      longBreakMinutes: { min: 1, max: 60 },
      blocksPerLongBreak: { min: 1, max: 10 },
      focusNudgeMinutes: { min: 5, max: 60 },
    });
  });
  it("lifts a too-small work block to 5 and caps a nudge at 60", () => {
    const { workMinutes: work, focusNudgeMinutes: nudge } = SETTING_RANGES;
    expect(clampInput("1", work.min, work.max)).toBe(5);
    expect(clampInput("", work.min, work.max)).toBe(5);
    expect(clampInput("99", nudge.min, nudge.max)).toBe(60);
  });
});
