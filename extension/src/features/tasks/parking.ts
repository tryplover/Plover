import type { TimerConfig, TimerState } from "@/features/timer/types";
import type { ParkedTimer, Task } from "@/shared/types";

export const MIN_PARK_MS = 30_000;

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function parkedFrom(
  timer: TimerState,
  config: TimerConfig,
  nowMs: number,
): ParkedTimer | null {
  if (timer.phase === "idle") return null;
  if (timer.phase === "work") {
    const remainingMs = Math.max(
      0,
      timer.phaseEndsAt - (timer.pausedAt ?? nowMs),
    );
    if (remainingMs < MIN_PARK_MS) return null;
    return {
      remainingMs,
      blocksCompleted: timer.blocksCompleted,
      parkedAt: nowMs,
    };
  }
  return {
    remainingMs: config.workMinutes * 60_000,
    blocksCompleted: timer.blocksCompleted,
    parkedAt: nowMs,
  };
}

export function resumePlan(
  task: Task,
  config: TimerConfig,
  nowMs: number,
): { endBy: number; blocksCompleted: number } {
  return {
    endBy: nowMs + (task.parked?.remainingMs ?? config.workMinutes * 60_000),
    blocksCompleted: task.parked?.blocksCompleted ?? 0,
  };
}

export function sortSavedTasks(
  tasks: Task[],
  activeTaskId: string | null,
): { open: Task[] } {
  const open = tasks
    .filter((task) => task.doneAt === null && task.id !== activeTaskId)
    .sort(
      (first, second) =>
        (second.lastActiveAt ?? second.createdAt) -
        (first.lastActiveAt ?? first.createdAt),
    );
  return { open };
}
