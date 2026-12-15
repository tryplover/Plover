import type { Session, Task } from "@/shared/types";
import {
  dailyFocus,
  focusByTask,
  focusMs,
  rangeStart,
  summarize,
} from "./stats";

export function dayOffset(time: number, offset: number) {
  const d = new Date(time);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + offset,
  ).getTime();
}

export function insights(sessions: Session[], tasks: Task[], today: number) {
  const since = dayOffset(today, -27);
  const until = dayOffset(today, 1);
  const dates = new Set<number>();
  const hours = new Map<number, number>();
  const recent: Session[] = [];
  for (const s of sessions) {
    if (s.startedAt >= until || !focusMs(s)) continue;
    dates.add(dayOffset(s.startedAt, 0));
    if (s.startedAt < since) continue;
    recent.push(s);
    const hour = new Date(s.startedAt).getHours();
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }
  const ranked = [...hours].sort((a, b) => b[1] - a[1]);
  const first = ranked[0];
  const peakHour =
    first && first[1] >= 3 && first[1] > (ranked[1]?.[1] ?? 0)
      ? first[0]
      : null;
  const last = dates.has(today) ? today : dayOffset(today, -1);
  let streak = 0;
  while (dates.has(dayOffset(last, -streak))) streak++;
  const days = dailyFocus(recent, today, 28);
  const active = days.filter((d) => d.focusMs > 0);
  const monday = rangeStart("week", today);
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const from = dayOffset(monday, (i - 4) * 7);
    return { from, ...summarize(sessions, tasks, from, dayOffset(from, 7)) };
  });
  return {
    days,
    weeks,
    streak,
    peakHour,
    activeDays: active.length,
    totalMs: active.reduce((sum, d) => sum + d.focusMs, 0),
    bestDay: active.sort((a, b) => b.focusMs - a.focusMs)[0],
    topTasks: focusByTask(recent, since, until).slice(0, 5),
  };
}
