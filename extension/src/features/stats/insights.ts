import {
  FREE_LIMITS,
  insightsSince,
  isPaid,
  type Plan,
} from "@/features/plan/limits";
import type { Session, Task } from "@/shared/types";
import { dailyFocus, focusMs, rangeStart, summarize } from "./stats";

export function dayOffset(time: number, offset: number) {
  const d = new Date(time);
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + offset,
  ).getTime();
}

function titleKey(title: string) {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}

function topTasks(sessions: Session[], from: number, to: number) {
  const groups = new Map<
    string,
    { taskId: string | null; title: string; focusMs: number; at: number }
  >();
  for (const s of sessions) {
    if (s.phase !== "work" || s.startedAt < from || s.startedAt >= to) continue;
    const title = s.taskId === null ? "" : (s.taskTitle?.trim() ?? "");
    const key = s.taskId === null ? "\0" : titleKey(title);
    const g = groups.get(key);
    if (!g) {
      groups.set(key, {
        taskId: s.taskId,
        title: title.replace(/\s+/g, " ") || "Untitled task",
        focusMs: focusMs(s),
        at: s.startedAt,
      });
      continue;
    }
    g.focusMs += focusMs(s);
    if (s.startedAt >= g.at) {
      g.at = s.startedAt;
      g.taskId = s.taskId;
      g.title = title.replace(/\s+/g, " ") || g.title;
    }
  }
  return [...groups.values()]
    .map(({ taskId, title, focusMs }) => ({ taskId, title, focusMs }))
    .sort((a, b) => b.focusMs - a.focusMs || a.title.localeCompare(b.title));
}

export const INSIGHTS_PORT = "plover-insights";
export type InsightsSnapshot = ReturnType<typeof insights>;
export function insights(
  plan: Plan,
  sessions: Session[],
  tasks: Task[],
  now: number,
  page = 0,
) {
  const today = dayOffset(now, 0);
  const paid = isPaid(plan);
  const length = paid ? 28 : FREE_LIMITS.insightsDays;
  const end = paid ? dayOffset(today, -page * length) : today;
  const since = paid ? dayOffset(end, 1 - length) : insightsSince(plan, now);
  const until = dayOffset(end, 1);
  const cutoff = paid ? 0 : since;
  let hasEarlier = tasks.some((t) => t.doneAt !== null && t.doneAt < since);
  const dates = new Set<number>();
  const hours = new Map<number, number>();
  const recent: Session[] = [];
  for (const s of sessions) {
    if (s.startedAt >= until || !focusMs(s)) continue;
    if (s.startedAt < since) hasEarlier = true;
    if (s.startedAt < cutoff) continue;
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
  const last = dates.has(end) ? end : dayOffset(end, -1);
  let streak = 0;
  while (dates.has(dayOffset(last, -streak))) streak++;
  const days = dailyFocus(recent, end, length);
  const active = days.filter((d) => d.focusMs > 0);
  const monday = rangeStart("week", end);
  const weeks = Array.from({ length: paid ? 4 : 0 }, (_, i) => {
    const from = dayOffset(monday, (i - 4) * 7);
    return { from, ...summarize(sessions, tasks, from, dayOffset(from, 7)) };
  });
  return {
    paid,
    hasEarlier,
    since,
    end,
    days,
    weeks,
    streak,
    peakHour,
    activeDays: active.length,
    totalMs: active.reduce((sum, d) => sum + d.focusMs, 0),
    bestDay: active.sort((a, b) => b.focusMs - a.focusMs)[0],
    topTasks: topTasks(recent, since, until).slice(0, 5),
  };
}
