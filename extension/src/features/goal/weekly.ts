import type { Session } from "@/shared/types";

export function weekStart(now: number): number {
  const date = new Date(now);
  const sinceMonday = (date.getDay() + 6) % 7;
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - sinceMonday,
  ).getTime();
}

export function focusedDays(sessions: Session[], now: number): boolean[] {
  const start = new Date(weekStart(now));
  const days = Array.from({ length: 7 }, () => false);
  for (const session of sessions) {
    if (session.phase !== "work" || !session.completed) continue;
    for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
      const from = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + dayIndex,
      );
      const to = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + dayIndex + 1,
      );
      if (
        session.startedAt >= from.getTime() &&
        session.startedAt < to.getTime()
      ) {
        days[dayIndex] = true;
        break;
      }
    }
  }
  return days;
}

export function goalProgress(
  sessions: Session[],
  now: number,
  goalDays: number | null,
): { done: number; goal: number; met: boolean; days: boolean[] } | null {
  if (goalDays === null) return null;
  const days = focusedDays(sessions, now);
  const done = days.filter(Boolean).length;
  return { done, goal: goalDays, met: done >= goalDays, days };
}
