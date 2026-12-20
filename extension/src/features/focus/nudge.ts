import type { Stopwatch } from "@/features/stopwatch/time";
import type { TimerState } from "@/features/timer/types";

export function isFocusNudgeDue(
  timer: TimerState,
  stopwatch: Stopwatch | null,
): boolean {
  if (isBreak(timer)) return false;
  return timer.pausedAt === null && (stopwatch?.pausedAt ?? null) === null;
}

function isBreak(timer: TimerState): boolean {
  return timer.phase === "shortBreak" || timer.phase === "longBreak";
}
