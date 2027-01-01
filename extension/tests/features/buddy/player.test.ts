import { T0 } from "../../support/clock";
import { describe, expect, it } from "vitest";
import {
  followAttention,
  needsAttention,
  playerMode,
  togglePanel,
} from "@/features/buddy/player";
import type { BuddySnapshot } from "@/features/buddy/buddy-state";

function snap(over: Partial<BuddySnapshot> = {}): BuddySnapshot {
  return {
    buddyState: "idle",
    nudgeText: null,
    checkInPending: false,
    awaitingStart: false,
    dragHintSeen: true,
    clock: null,
    stopwatch: null,
    ...over,
  };
}

const clock = (
  phase: "work" | "shortBreak" | "longBreak",
  pausedAt: number | null = null,
) => ({ phase, phaseEndsAt: T0 + 60_000, pausedAt });

describe("playerMode", () => {
  it("is idle with no clock", () => {
    expect(playerMode(snap())).toBe("idle");
  });

  it("is waiting while the next block waits for Start", () => {
    expect(playerMode(snap({ awaitingStart: true }))).toBe("waiting");
  });

  it("is stopwatch while one runs or is paused", () => {
    const stopwatch = { startedAt: T0, pausedAt: null, pausedMs: 0 };
    expect(playerMode(snap({ stopwatch }))).toBe("stopwatch");
    expect(
      playerMode(snap({ stopwatch: { ...stopwatch, pausedAt: T0 + 1 } })),
    ).toBe("stopwatch");
  });

  it("is running during an unpaused work block", () => {
    expect(playerMode(snap({ clock: clock("work") }))).toBe("running");
  });

  it("is break during an unpaused short or long break", () => {
    expect(playerMode(snap({ clock: clock("shortBreak") }))).toBe("break");
    expect(playerMode(snap({ clock: clock("longBreak") }))).toBe("break");
  });

  it("is paused when the clock is paused, in any phase", () => {
    expect(playerMode(snap({ clock: clock("work", T0) }))).toBe("paused");
    expect(playerMode(snap({ clock: clock("shortBreak", T0) }))).toBe("paused");
  });

  it("prefers waiting over a stale clock", () => {
    expect(
      playerMode(snap({ awaitingStart: true, clock: clock("work", T0) })),
    ).toBe("waiting");
  });
});

describe("needsAttention", () => {
  it("is true for a pending check-in or a visible nudge", () => {
    expect(needsAttention(snap({ checkInPending: true }))).toBe(true);
    expect(needsAttention(snap({ nudgeText: "Still on it?" }))).toBe(true);
  });

  it("is false otherwise, including while waiting for Start", () => {
    expect(needsAttention(snap())).toBe(false);
    expect(needsAttention(snap({ awaitingStart: true }))).toBe(false);
  });
});

describe("followAttention", () => {
  const closed = { open: false, auto: false };

  it("opens the panel by itself when attention starts", () => {
    expect(followAttention(closed, false, true)).toEqual({
      open: true,
      auto: true,
    });
  });

  it("closes a panel it opened by itself when attention ends", () => {
    expect(followAttention({ open: true, auto: true }, true, false)).toEqual(
      closed,
    );
  });

  it("leaves a panel the user opened open when attention ends", () => {
    const user = { open: true, auto: false };
    expect(followAttention(user, true, false)).toBe(user);
  });

  it("does not take over a panel the user already opened", () => {
    const user = { open: true, auto: false };
    expect(followAttention(user, false, true)).toBe(user);
  });

  it("changes nothing while attention holds steady", () => {
    expect(followAttention(closed, true, true)).toBe(closed);
    expect(followAttention(closed, false, false)).toBe(closed);
  });

  it("stays closed when the user closed the auto-opened panel", () => {
    expect(followAttention(closed, true, false)).toBe(closed);
  });
});

describe("togglePanel", () => {
  it("flips open and makes the panel the user's", () => {
    expect(togglePanel({ open: false, auto: false })).toEqual({
      open: true,
      auto: false,
    });
    expect(togglePanel({ open: true, auto: true })).toEqual({
      open: false,
      auto: false,
    });
  });
});
