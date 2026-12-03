import { describe, expect, it } from "vitest";
import { IDLE_TIMER, pauseTimer, startTimer } from "@/features/timer/machine";
import { phaseProgress } from "@/features/timer/progress";
import type { TimerConfig, TimerState } from "@/features/timer/types";

const MIN = 60_000;
const T0 = 1_000_000;
const config: TimerConfig = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  blocksPerLongBreak: 4,
};

describe("phaseProgress", () => {
  it("is 0 when idle", () => {
    expect(phaseProgress(IDLE_TIMER, config, T0)).toBe(0);
  });

  it("is 0 at the start and grows to 1 at the end of a work block", () => {
    const { state } = startTimer(config, T0);
    expect(phaseProgress(state, config, T0)).toBe(0);
    expect(phaseProgress(state, config, T0 + 5 * MIN)).toBeCloseTo(0.2);
    expect(phaseProgress(state, config, T0 + 25 * MIN)).toBe(1);
  });

  it("uses the break length for break phases", () => {
    const state: TimerState = {
      phase: "shortBreak",
      phaseEndsAt: T0 + 5 * MIN,
      blocksCompleted: 1,
      pausedAt: null,
    };
    expect(phaseProgress(state, config, T0)).toBeCloseTo(0);
    expect(phaseProgress(state, config, T0 + 3 * MIN)).toBeCloseTo(0.6);
    const long: TimerState = {
      ...state,
      phase: "longBreak",
      phaseEndsAt: T0 + 15 * MIN,
    };
    expect(phaseProgress(long, config, T0 + 15 * MIN - 5 * MIN)).toBeCloseTo(
      2 / 3,
    );
  });

  it("freezes at the pause time", () => {
    const { state } = startTimer(config, T0);
    const paused = pauseTimer(state, T0 + 10 * MIN).state;
    expect(phaseProgress(paused, config, T0 + 20 * MIN)).toBeCloseTo(0.4);
  });

  it("is 0 for a block waiting for Start", () => {
    const waiting: TimerState = {
      phase: "work",
      phaseEndsAt: T0 + 25 * MIN,
      blocksCompleted: 1,
      pausedAt: T0,
    };
    expect(phaseProgress(waiting, config, T0 + 9 * MIN)).toBe(0);
  });

  it("clamps to 0 to 1 when the block was shortened or overdue", () => {
    const longer: TimerState = {
      phase: "work",
      phaseEndsAt: T0 + 60 * MIN,
      blocksCompleted: 0,
      pausedAt: null,
    };
    expect(phaseProgress(longer, config, T0)).toBe(0);
    expect(phaseProgress(longer, config, T0 + 90 * MIN)).toBe(1);
  });
});
