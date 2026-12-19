import { addDays, startOfDay } from "@/features/stats/days";
import { focusMs, isPomodoro } from "@/features/stats/session";
import type { Session, Task } from "@/shared/types";

export interface TaskStats {
  blocks: number;
  focusMs: number;
}

export function taskStats(task: Task, sessions: Session[]): TaskStats {
  const own = sessions.filter((session) => session.taskId === task.id);
  return {
    blocks: own.filter(isPomodoro).length,
    focusMs: own.reduce((sum, session) => sum + focusMs(session), 0),
  };
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} m`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

function dayLabel(dayMs: number, now: number): string {
  const today = startOfDay(now);
  if (dayMs === today) return "Today";
  if (dayMs === addDays(today, -1)) return "Yesterday";
  const date = new Date(dayMs);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date(today).getFullYear() && {
      year: "numeric",
    }),
  });
}

export function lastWorkedLabel(ts: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  const date = new Date(ts);
  if (days <= 6)
    return date.toLocaleDateString(undefined, { weekday: "short" });
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date(now).getFullYear() && {
      year: "numeric",
    }),
  });
}

export function groupDoneByDay(
  tasks: Task[],
  now: number,
): { label: string; tasks: Task[] }[] {
  const done = tasks
    .filter((task) => task.doneAt !== null)
    .sort((first, second) => (second.doneAt ?? 0) - (first.doneAt ?? 0));
  const groups: { day: number; label: string; tasks: Task[] }[] = [];
  for (const task of done) {
    const day = startOfDay(task.doneAt ?? 0);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.tasks.push(task);
    else groups.push({ day, label: dayLabel(day, now), tasks: [task] });
  }
  return groups.map(({ label, tasks: list }) => ({ label, tasks: list }));
}
