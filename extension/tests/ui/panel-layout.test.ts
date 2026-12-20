import { describe, expect, it } from "vitest";
import { eyebrowFor, floorYFor } from "@/ui/components/panel-layout";

describe("floorYFor", () => {
  it("keeps the floor offsets per surface and state", () => {
    expect(floorYFor("popup", "now", true)).toBe(130);
    expect(floorYFor("popup", "now", true, "modeSwitch")).toBe(76);
    expect(floorYFor("buddy", "now", true)).toBe(92);
    expect(floorYFor("buddy", "now", true, "modeSwitch")).toBe(92);
    expect(floorYFor("buddy", "now", true, "sandy")).toBe(106);
    expect(floorYFor("buddy", "now", false, "sandy")).toBe(44);
    expect(floorYFor("popup", "now", false)).toBe(42);
    expect(floorYFor("buddy", "now", false)).toBe(44);
    expect(floorYFor("popup", "tasks", true)).toBe(56);
  });
});

describe("eyebrowFor", () => {
  it("names the next block while waiting to start", () => {
    expect(eyebrowFor("work", true, true)).toBe("Next block");
  });
  it("names focus work blocks and breaks", () => {
    expect(eyebrowFor("work", true, false)).toBe("Focus · Work block");
    expect(eyebrowFor("shortBreak", false, false)).toBe("Break");
    expect(eyebrowFor("idle", false, false)).toBe("Plover · Today");
  });
});
