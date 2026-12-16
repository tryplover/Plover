import { describe, expect, it } from "vitest";
import {
  PLAYER_HEIGHT,
  PLAYER_SCALE,
  panelOffset,
  playerHeight,
} from "@/features/buddy/size";

describe("PLAYER_SCALE", () => {
  it("keeps medium at the designed size", () => {
    expect(PLAYER_SCALE.medium).toBe(1);
    expect(playerHeight("medium")).toBe(PLAYER_HEIGHT);
  });

  it("grows small < medium < large", () => {
    expect(playerHeight("small")).toBeLessThan(playerHeight("medium"));
    expect(playerHeight("medium")).toBeLessThan(playerHeight("large"));
  });

  it("rounds to whole pixels", () => {
    for (const size of ["small", "medium", "large"] as const)
      expect(Number.isInteger(playerHeight(size))).toBe(true);
  });
});

describe("panelOffset", () => {
  it("clears the player, the gap, the menu and a second gap", () => {
    expect(panelOffset("medium", 16, 8, 28)).toBe(
      16 + PLAYER_HEIGHT + 8 + 28 + 8,
    );
  });

  it("grows by exactly the player height difference for large", () => {
    expect(
      panelOffset("large", 16, 8, 28) - panelOffset("medium", 16, 8, 28),
    ).toBe(playerHeight("large") - playerHeight("medium"));
  });
});
