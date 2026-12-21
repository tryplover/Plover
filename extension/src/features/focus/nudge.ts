import type { Stopwatch } from "@/features/stopwatch/time";
import type { TimerState } from "@/features/timer/types";

export function isFocusNudgeDue(
  timer: TimerState,
  stopwatch: Stopwatch | null,
): boolean {
  const workBlockRunning = timer.phase === "work" && timer.pausedAt === null;
  const stopwatchRunning = stopwatch !== null && stopwatch.pausedAt === null;
  return workBlockRunning || stopwatchRunning;
}
