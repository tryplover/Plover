import {
  FREE_LIMITS,
  insightsSince,
  isPaid,
  type Plan,
} from "@/features/plan/limits";
import type { Session, Task } from "@/shared/types";
import { addDays, startOfDay, startOfWeek } from "./days";
import { focusMs, startedWithin, UNTITLED_TASK } from "./session";
import { dailyFocus, summarize } from "./stats";

function titleKey(title: string) {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}

interface TopTask {
  taskId: string | null;
  title: string;
  focusMs: number;
  at: number;
}

function collapseSpaces(title: string): string {
  return title.replace(/\s+/g, " ");
}

function addToTopTasks(groups: Map<string, TopTask>, session: Session): void {
  const title =
    session.taskId === null ? "" : (session.taskTitle?.trim() ?? "");
  const key = session.taskId === null ? "\0" : titleKey(title);
  const group = groups.get(key);
  if (!group) {
    groups.set(key, {
      taskId: session.taskId,
      title: collapseSpaces(title) || UNTITLED_TASK,
      focusMs: focusMs(session),
      at: session.startedAt,
    });
    return;
  }
  group.focusMs += focusMs(session);
  if (session.startedAt < group.at) return;
  group.at = session.startedAt;
  group.taskId = session.taskId;
  group.title = collapseSpaces(title) || group.title;
}

function topTasks(sessions: Session[], from: number, to: number) {
  const groups = new Map<string, TopTask>();
  for (const session of sessions) {
    if (session.phase !== "work" || !startedWithin(session, from, to)) continue;
    addToTopTasks(groups, session);
  }
  return [...groups.values()]
    .map(({ taskId, title, focusMs: focus }) => ({
      taskId,
      title,
      focusMs: focus,
    }))
    .sort(
      (first, second) =>
        second.focusMs - first.focusMs ||
        first.title.localeCompare(second.title),
    );
}

interface InsightsWindow {
  paid: boolean;
  length: number;
  end: number;
  since: number;
  until: number;
}

function insightsWindow(plan: Plan, now: number, page: number): InsightsWindow {
  const today = startOfDay(now);
  const paid = isPaid(plan);
  const length = paid ? 28 : FREE_LIMITS.insightsDays;
  const end = paid ? addDays(today, -page * length) : today;
  const since = paid ? addDays(end, 1 - length) : insightsSince(plan, now);
  return { paid, length, end, since, until: addDays(end, 1) };
}

interface SessionScan {
  hasEarlier: boolean;
  dates: Set<number>;
  hours: Map<number, number>;
  recent: Session[];
}

function scanSessions(
  sessions: Session[],
  tasks: Task[],
  window: InsightsWindow,
): SessionScan {
  const { since, until, paid } = window;
  const cutoff = paid ? 0 : since;
  const scan: SessionScan = {
    hasEarlier: tasks.some(
      (task) => task.doneAt !== null && task.doneAt < since,
    ),
    dates: new Set(),
    hours: new Map(),
    recent: [],
  };
  for (const session of sessions) {
    if (session.startedAt >= until || !focusMs(session)) continue;
    if (session.startedAt < since) scan.hasEarlier = true;
    if (session.startedAt < cutoff) continue;
    scan.dates.add(startOfDay(session.startedAt));
    if (session.startedAt < since) continue;
    scan.recent.push(session);
    const hour = new Date(session.startedAt).getHours();
    scan.hours.set(hour, (scan.hours.get(hour) ?? 0) + 1);
  }
  return scan;
}

function peakHourOf(hours: Map<number, number>): number | null {
  const ranked = [...hours].sort((first, second) => second[1] - first[1]);
  const first = ranked[0];
  if (!first) return null;
  return first[1] >= 3 && first[1] > (ranked[1]?.[1] ?? 0) ? first[0] : null;
}

function streakOf(dates: Set<number>, end: number): number {
  const last = dates.has(end) ? end : addDays(end, -1);
  let streak = 0;
  while (dates.has(addDays(last, -streak))) streak++;
  return streak;
}

function weeklyComparison(
  sessions: Session[],
  tasks: Task[],
  end: number,
  paid: boolean,
) {
  const monday = startOfWeek(end);
  return Array.from({ length: paid ? 4 : 0 }, (_, index) => {
    const from = addDays(monday, (index - 4) * 7);
    return { from, ...summarize(sessions, tasks, from, addDays(from, 7)) };
  });
}

export const INSIGHTS_PORT = "plover-insights";
export type InsightsSnapshot = ReturnType<typeof insights>;
// eslint-disable-next-line max-params -- state-port.ts (another owner) calls this with five arguments
export function insights(
  plan: Plan,
  sessions: Session[],
  tasks: Task[],
  now: number,
  page = 0,
) {
  const window = insightsWindow(plan, now, page);
  const { paid, length, end, since, until } = window;
  const scan = scanSessions(sessions, tasks, window);
  const days = dailyFocus(scan.recent, end, length);
  const active = days.filter((day) => day.focusMs > 0);
  return {
    paid,
    hasEarlier: scan.hasEarlier,
    since,
    end,
    days,
    weeks: weeklyComparison(sessions, tasks, end, paid),
    streak: streakOf(scan.dates, end),
    peakHour: peakHourOf(scan.hours),
    activeDays: active.length,
    totalMs: active.reduce((sum, day) => sum + day.focusMs, 0),
    bestDay: active.sort((first, second) => second.focusMs - first.focusMs)[0],
    topTasks: topTasks(scan.recent, since, until).slice(0, 5),
  };
}
