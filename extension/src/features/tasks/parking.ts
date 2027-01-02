import type { TimerConfig, TimerState } from "@/features/timer/types";
import type { ParkedTimer, Task } from "@/shared/types";

export const MIN_PARK_MS = 30_000;
export const JUST_FIVE_MS = 5 * 60_000;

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

export function resumeMs(
  task: Task,
  workMinutes: number,
  justFive: boolean,
): number {
  const saved = task.parked?.remainingMs;
  if (saved === undefined || (justFive && saved <= JUST_FIVE_MS))
    return workMinutes * 60_000;
  return saved;
}

export function resumePlan(
  task: Task,
  config: TimerConfig,
  nowMs: number,
  justFive = false,
): { endBy: number; blocksCompleted: number } {
  return {
    endBy: nowMs + resumeMs(task, config.workMinutes, justFive),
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
