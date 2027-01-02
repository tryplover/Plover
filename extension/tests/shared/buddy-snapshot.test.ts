import { describe, expect, it } from "vitest";
import { parseBuddySnapshot } from "@/shared/buddy-snapshot";

const VALID = {
  buddyState: "working",
  nudgeText: null,
  checkInPending: false,
  awaitingStart: false,
  dragHintSeen: true,
  clock: { phase: "work", phaseEndsAt: 5, pausedAt: null },
  stopwatch: null,
};

describe("parseBuddySnapshot", () => {
  it("accepts a valid snapshot with and without a clock", () => {
    expect(parseBuddySnapshot(VALID)).toEqual(VALID);
    expect(parseBuddySnapshot({ ...VALID, clock: null })).toEqual({
      ...VALID,
      clock: null,
    });
  });

  it("drops fields the buddy does not know", () => {
    expect(parseBuddySnapshot({ ...VALID, secret: "x" })).toEqual(VALID);
  });

  it("reads a stopwatch's times and nothing else of it", () => {
    const stopwatch = { startedAt: 1, pausedAt: null, pausedMs: 0 };
    expect(
      parseBuddySnapshot({
        ...VALID,
        stopwatch: { ...stopwatch, taskTitle: "Essay" },
      }),
    ).toEqual({ ...VALID, stopwatch });
    expect(
      parseBuddySnapshot({ ...VALID, stopwatch: { startedAt: "1" } }),
    ).toBeUndefined();
  });

  it("rejects non-objects, unknown states and bad clocks", () => {
    expect(parseBuddySnapshot(null)).toBeUndefined();
    expect(parseBuddySnapshot("idle")).toBeUndefined();
    expect(
      parseBuddySnapshot({ ...VALID, buddyState: "dancing" }),
    ).toBeUndefined();
    expect(parseBuddySnapshot({ ...VALID, nudgeText: 3 })).toBeUndefined();
    expect(
      parseBuddySnapshot({ ...VALID, clock: { phase: "work" } }),
    ).toBeUndefined();
    expect(parseBuddySnapshot({ ...VALID, clock: undefined })).toBeUndefined();
  });
});
