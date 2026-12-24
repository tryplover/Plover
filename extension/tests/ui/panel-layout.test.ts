import { makeFocus } from "../support/factories";
import { describe, expect, it } from "vitest";
import {
  derivePanelFacts,
  eyebrowFor,
  floorYFor,
  idleHeroFor,
} from "@/ui/components/panel-layout";
import { DEFAULT_LOCAL } from "@/shared/storage";
import type { LocalState } from "@/shared/types";

describe("idleHeroFor", () => {
  const NOW = 1_000_000;
  const heroWith = (overrides: Partial<LocalState>) =>
    idleHeroFor({
      facts: derivePanelFacts(
        { ...DEFAULT_LOCAL, needsSignIn: false, ...overrides },
        NOW,
      ),
    });
  const transient = DEFAULT_LOCAL.transient;

  it.each<[string, Partial<LocalState>]>([
    ["nothing is running", {}],
    ["focus mode is on", { focus: makeFocus({ on: true, startedAt: NOW }) }],
    [
      "a task was just finished",
      { transient: { ...transient, celebrateUntil: NOW + 1000 } },
    ],
    [
      "a reminder is still showing",
      {
        transient: {
          ...transient,
          nudgeText: "Still on track?",
          nudgeUntil: NOW + 1000,
        },
      },
    ],
    [
      "a check-in is waiting",
      { transient: { ...transient, checkInPending: true } },
    ],
  ])("keeps the large bird when %s", (_, overrides) => {
    expect(heroWith(overrides)).toBe("sandy");
  });

  it("shows the buddy on the sign-in view", () => {
    expect(heroWith({ needsSignIn: true })).toBe("buddy");
  });
});

describe("floorYFor", () => {
  it("keeps the floor offsets per surface and state", () => {
    expect(floorYFor("popup", "now", true)).toBe(130);
    expect(floorYFor("buddy", "now", true)).toBe(92);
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
