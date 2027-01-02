import { describe, expect, it } from "vitest";
import {
  FOCUS_GRACE_MS,
  liveUnlock,
  minutesAndSeconds,
  needsUnlock,
  parseUnlockGoal,
  remainingWaitMs,
  UNLOCK_IDLE_MS,
  waitEndsAt,
} from "@/features/unlock/wait";
import type { Unlock, UnlockGoal } from "@/shared/types";
import { T0 } from "../../support/clock";
import { makeFocus } from "../../support/factories";

const PEEK: UnlockGoal = { kind: "peek", domain: "a.com", minutes: 5 };
const END: UnlockGoal = { kind: "endFocus" };

const waiting = (goal: UnlockGoal): Unlock => ({ goal, startedAt: T0 });

describe("waitEndsAt", () => {
  it.each([
    [PEEK, 30_000],
    [END, 60_000],
  ])("ends the wait of %o after %i ms", (goal, waitMs) => {
    expect(waitEndsAt(waiting(goal))).toBe(T0 + waitMs);
  });
});

describe("remainingWaitMs", () => {
  it.each([
    ["never shows more than the whole wait", -2_000, 60_000],
    ["counts down", 18_000, 42_000],
    ["stops at zero", 90_000, 0],
  ])("%s", (_, waitedMs, remainingMs) => {
    expect(remainingWaitMs(waiting(END), T0 + waitedMs)).toBe(remainingMs);
  });
});

describe("minutesAndSeconds", () => {
  it.each([
    [60_000, "1:00"],
    [8_001, "0:09"],
    [0, "0:00"],
  ])("shows %i ms as %s", (ms, text) => {
    expect(minutesAndSeconds(ms)).toBe(text);
  });
});

describe("liveUnlock", () => {
  it("drops a wait left for 10 minutes after it was over", () => {
    const unlock = waiting(PEEK);
    const focus = makeFocus({ on: true, unlock });
    const deadline = waitEndsAt(unlock) + UNLOCK_IDLE_MS;
    expect(liveUnlock(focus, deadline - 1)).toBe(unlock);
    expect(liveUnlock(focus, deadline)).toBeNull();
  });

  it("keeps a new wait on a page whose clock is a second behind", () => {
    const unlock = waiting(PEEK);
    const focus = makeFocus({ on: true, unlock });
    expect(liveUnlock(focus, T0 - 1000)).toBe(unlock);
  });

  it("has nothing while focus is off", () => {
    expect(liveUnlock(makeFocus({ unlock: waiting(PEEK) }), T0)).toBeNull();
  });
});

describe("needsUnlock", () => {
  const held = makeFocus({ on: true, startedAt: T0, heldSites: ["a.com"] });

  it("allows the first minute, then requires the wait", () => {
    expect(needsUnlock(held, T0 + FOCUS_GRACE_MS - 1)).toBe(false);
    expect(needsUnlock(held, T0 + FOCUS_GRACE_MS)).toBe(true);
  });

  it("requires nothing when focus blocks nothing or is off", () => {
    const later = T0 + FOCUS_GRACE_MS;
    expect(needsUnlock({ ...held, heldSites: [] }, later)).toBe(false);
    expect(needsUnlock({ ...held, on: false }, later)).toBe(false);
  });

  it("requires the wait when the start time is unknown", () => {
    expect(needsUnlock({ ...held, startedAt: null }, T0)).toBe(true);
  });
});

describe("parseUnlockGoal", () => {
  it.each([PEEK, END])("reads %o", (goal) => {
    expect(parseUnlockGoal(goal)).toEqual(goal);
  });

  it.each([
    ["nothing", undefined],
    ["an unknown kind", { kind: "other" }],
    ["a missing domain", { kind: "peek", minutes: 5 }],
    ["a fraction", { ...PEEK, minutes: 2.5 }],
    ["zero minutes", { ...PEEK, minutes: 0 }],
    ["over 15 minutes", { ...PEEK, minutes: 16 }],
    ["minutes as text", { ...PEEK, minutes: "5" }],
    ["a non-string domain", { ...PEEK, domain: 42 }],
  ])("rejects %s", (_name, raw) => {
    expect(parseUnlockGoal(raw)).toBeUndefined();
  });
});
