import { remainingSeconds } from "@/features/timer/machine";
import type { TimerConfig, TimerState } from "@/features/timer/types";

function phaseSeconds(state: TimerState, config: TimerConfig): number {
  if (state.phase === "work") return config.workMinutes * 60;
  if (state.phase === "shortBreak") return config.shortBreakMinutes * 60;
  return config.longBreakMinutes * 60;
}

export function phaseProgress(
  state: TimerState,
  config: TimerConfig,
  nowMs: number,
): number {
  if (state.phase === "idle") return 0;
  const total = phaseSeconds(state, config);
  if (total <= 0) return 0;
  const progress = 1 - remainingSeconds(state, nowMs) / total;
  return Math.min(1, Math.max(0, progress));
}
