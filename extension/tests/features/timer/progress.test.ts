import { describe, expect, it } from "vitest";
import {
  IDLE_TIMER,
  pauseTimer,
  resumeTimer,
  startTimer,
} from "@/features/timer/machine";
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
const started = { phaseStartedAt: T0, phasePausedMs: 0 };

describe("phaseProgress", () => {
  it("is 0 when idle", () => {
    expect(
      phaseProgress(IDLE_TIMER, { phaseStartedAt: null, phasePausedMs: 0 }, T0),
    ).toBe(0);
  });

  it("is 0 at the start and grows to 1 at the end of a work block", () => {
    const { state } = startTimer(config, T0);
    expect(phaseProgress(state, started, T0)).toBe(0);
    expect(phaseProgress(state, started, T0 + 5 * MIN)).toBeCloseTo(0.2);
    expect(phaseProgress(state, started, T0 + 25 * MIN)).toBe(1);
  });

  it("uses the block's planned length, not the configured one", () => {
    const { state } = startTimer(config, T0, { endBy: T0 + 10 * MIN });
    expect(phaseProgress(state, started, T0 + 5 * MIN)).toBeCloseTo(0.5);
    const changed: TimerState = { ...state, phase: "shortBreak" };
    expect(phaseProgress(changed, started, T0 + 2 * MIN)).toBeCloseTo(0.2);
  });

  it("freezes at the pause time", () => {
    const { state } = startTimer(config, T0);
    const paused = pauseTimer(state, T0 + 10 * MIN).state;
    expect(phaseProgress(paused, started, T0 + 20 * MIN)).toBeCloseTo(0.4);
  });

  it("leaves time spent paused out of the planned length", () => {
    const { state } = startTimer(config, T0);
    const paused = pauseTimer(state, T0 + 10 * MIN).state;
    const resumed = resumeTimer(paused, T0 + 30 * MIN).state;
    const timing = { phaseStartedAt: T0, phasePausedMs: 20 * MIN };
    expect(phaseProgress(resumed, timing, T0 + 30 * MIN)).toBeCloseTo(0.4);
    expect(phaseProgress(resumed, timing, T0 + 45 * MIN)).toBe(1);
  });

  it("is 0 for a block waiting for Start", () => {
    const waiting: TimerState = {
      phase: "work",
      phaseEndsAt: T0 + 25 * MIN,
      blocksCompleted: 1,
      pausedAt: T0,
    };
    expect(phaseProgress(waiting, started, T0 + 9 * MIN)).toBe(0);
  });

  it("is 0 when the start time is unknown", () => {
    const { state } = startTimer(config, T0);
    expect(
      phaseProgress(
        state,
        { phaseStartedAt: null, phasePausedMs: 0 },
        T0 + 5 * MIN,
      ),
    ).toBe(0);
  });

  it("clamps to 0 to 1 when the block ran over", () => {
    const { state } = startTimer(config, T0);
    expect(phaseProgress(state, started, T0 + 90 * MIN)).toBe(1);
    expect(
      phaseProgress(state, { phaseStartedAt: T0 + MIN, phasePausedMs: 0 }, T0),
    ).toBe(0);
  });
});
