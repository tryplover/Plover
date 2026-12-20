import { describe, expect, it } from "vitest";
import { isFocusNudgeDue } from "@/features/focus/nudge";
import { IDLE_TIMER } from "@/features/timer/machine";
import type { TimerState } from "@/features/timer/types";

const NOW = 1_000_000;
const timer = (
  phase: TimerState["phase"],
  pausedAt: number | null = null,
): TimerState => ({ phase, phaseEndsAt: NOW, blocksCompleted: 0, pausedAt });
const watch = (pausedAt: number | null) => ({
  taskId: null,
  taskTitle: null,
  startedAt: NOW,
  pausedAt,
  pausedMs: 0,
});

describe("isFocusNudgeDue", () => {
  it("nudges with no timer running, as focus alone means working", () => {
    expect(isFocusNudgeDue(IDLE_TIMER, null)).toBe(true);
  });

  it("nudges during an unpaused work block or stopwatch", () => {
    expect(isFocusNudgeDue(timer("work"), null)).toBe(true);
    expect(isFocusNudgeDue(IDLE_TIMER, watch(null))).toBe(true);
  });

  it("stays quiet on a break", () => {
    expect(isFocusNudgeDue(timer("shortBreak"), null)).toBe(false);
    expect(isFocusNudgeDue(timer("longBreak"), null)).toBe(false);
  });

  it("stays quiet while the timer or the stopwatch is paused", () => {
    expect(isFocusNudgeDue(timer("work", NOW), null)).toBe(false);
    expect(isFocusNudgeDue(IDLE_TIMER, watch(NOW))).toBe(false);
  });
});
