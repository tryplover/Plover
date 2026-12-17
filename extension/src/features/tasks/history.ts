import type { Session, Task } from "@/shared/types";

export interface TaskStats {
  blocks: number;
  focusMs: number;
}

export function taskStats(task: Task, sessions: Session[]): TaskStats {
  let blocks = 0;
  let focusMs = 0;
  for (const s of sessions) {
    if (s.taskId !== task.id || s.phase !== "work") continue;
    focusMs += Math.max(0, s.endedAt - s.startedAt - (s.pausedMs ?? 0));
    if (s.completed && s.mode !== "stopwatch") blocks += 1;
  }
  return { blocks, focusMs };
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} m`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} m`;
}

function dayStart(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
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
    .filter((t) => t.doneAt !== null)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const groups: { day: number; label: string; tasks: Task[] }[] = [];
  for (const t of done) {
    const day = dayStart(t.doneAt ?? 0);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.tasks.push(t);
    else groups.push({ day, label: dayLabel(day, now), tasks: [t] });
  }
  return groups.map(({ label, tasks: list }) => ({ label, tasks: list }));
}
