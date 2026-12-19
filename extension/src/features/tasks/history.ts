import type { Session, Task } from "@/shared/types";

export interface TaskStats {
  blocks: number;
  focusMs: number;
}

export function taskStats(task: Task, sessions: Session[]): TaskStats {
  let blocks = 0;
  let focusMs = 0;
  for (const session of sessions) {
    if (session.taskId !== task.id || session.phase !== "work") continue;
    focusMs += Math.max(
      0,
      session.endedAt - session.startedAt - (session.pausedMs ?? 0),
    );
    if (session.completed && session.mode !== "stopwatch") blocks += 1;
  }
  return { blocks, focusMs };
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} m`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

function dayStart(ms: number): number {
  const date = new Date(ms);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

function dayLabel(dayMs: number, now: number): string {
  const today = new Date(dayStart(now));
  if (dayMs === today.getTime()) return "Today";
  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
  );
  if (dayMs === yesterday.getTime()) return "Yesterday";
  const date = new Date(dayMs);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== today.getFullYear() && { year: "numeric" }),
  });
}

export function lastWorkedLabel(ts: number, now: number): string {
  const days = Math.round((dayStart(now) - dayStart(ts)) / 86400000);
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
    const day = dayStart(task.doneAt ?? 0);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.tasks.push(task);
    else groups.push({ day, label: dayLabel(day, now), tasks: [task] });
  }
  return groups.map(({ label, tasks: list }) => ({ label, tasks: list }));
}
