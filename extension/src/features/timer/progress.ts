import { remainingSeconds } from "@/features/timer/machine";
import type { TimerState } from "@/features/timer/types";

export interface PhaseTiming {
  phaseStartedAt: number | null;
  phasePausedMs: number;
}

export function phaseProgress(
  state: TimerState,
  { phaseStartedAt, phasePausedMs }: PhaseTiming,
  nowMs: number,
): number {
  if (state.phase === "idle" || phaseStartedAt === null) return 0;
  const total = (state.phaseEndsAt - phaseStartedAt - phasePausedMs) / 1000;
  if (total <= 0) return 0;
  const progress = 1 - remainingSeconds(state, nowMs) / total;
  return Math.min(1, Math.max(0, progress));
}
