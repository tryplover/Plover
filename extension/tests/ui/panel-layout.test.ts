import { describe, expect, it } from "vitest";
import {
  derivePanelFacts,
  eyebrowFor,
  floorYFor,
  idleHeroFor,
} from "@/ui/components/panel-layout";
import { DEFAULT_LOCAL } from "@/shared/storage";

describe("idleHeroFor", () => {
  const NOW = 1_000_000;
  function heroWith(focusOn: boolean) {
    const local = {
      ...DEFAULT_LOCAL,
      needsSignIn: false,
      focus: { on: focusOn, startedAt: focusOn ? NOW : null },
    };
    return idleHeroFor({ local, facts: derivePanelFacts(local, NOW) });
  }

  it("keeps the same idle hero when focus mode turns on", () => {
    expect(heroWith(false)).toBe("sandy");
    expect(heroWith(true)).toBe("sandy");
  });
});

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
