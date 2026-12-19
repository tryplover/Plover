import type { Session, Task } from "@/shared/types";
import { cycleKeyOf } from "./cycles";
import { addDays, startOfDay, startOfWeek } from "./days";
import { focusMs, isPomodoro, startedWithin, UNTITLED_TASK } from "./session";

export type StatsRange = "today" | "week" | "all";

export interface Summary {
  focusMs: number;
  pomodoros: number;
  shortBreaks: number;
  longBreaks: number;
  cycles: number;
  tasksDone: number;
}

export interface DayFocus {
  label: string;
  dayStart: number;
  dayEnd: number;
  focusMs: number;
  pomodoros: number;
}

export interface TaskFocus {
  taskId: string | null;
  title: string;
  focusMs: number;
  blocks: number;
}

export function rangeStart(range: StatsRange, now: number): number {
  if (range === "all") return 0;
  if (range === "today") return startOfDay(now);
  return startOfWeek(now);
}

export function summarize(
  sessions: Session[],
  tasks: Task[],
  from: number,
  to: number,
): Summary {
  const summary: Summary = {
    focusMs: 0,
    pomodoros: 0,
    shortBreaks: 0,
    longBreaks: 0,
    cycles: 0,
    tasksDone: 0,
  };
  const cycles = new Set<string>();
  const keyOf = cycleKeyOf(sessions);
  for (const session of sessions) {
    if (!startedWithin(session, from, to)) continue;
    countSession(summary, cycles, session, keyOf);
  }
  summary.cycles = cycles.size;
  summary.tasksDone = tasks.filter(
    (task) => task.doneAt !== null && task.doneAt >= from && task.doneAt < to,
  ).length;
  return summary;
}

function countSession(
  summary: Summary,
  cycles: Set<string>,
  session: Session,
  keyOf: (session: Session) => string,
): void {
  if (session.phase === "shortBreak") summary.shortBreaks += 1;
  else if (session.phase !== "work") summary.longBreaks += 1;
  else {
    summary.focusMs += focusMs(session);
    if (session.mode === "stopwatch") return;
    if (session.completed) summary.pomodoros += 1;
    cycles.add(keyOf(session));
  }
}

function focusForDay(sessions: Session[], day: number): DayFocus {
  const next = addDays(day, 1);
  const inDay = sessions.filter(
    (session) => session.phase === "work" && startedWithin(session, day, next),
  );
  return {
    label: new Date(day).toLocaleDateString(undefined, { weekday: "short" }),
    dayStart: day,
    dayEnd: next,
    focusMs: inDay.reduce((sum, session) => sum + focusMs(session), 0),
    pomodoros: inDay.filter(isPomodoro).length,
  };
}

export function dailyFocus(
  sessions: Session[],
  now: number,
  days = 7,
): DayFocus[] {
  const today = startOfDay(now);
  const out: DayFocus[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    out.push(focusForDay(sessions, addDays(today, -offset)));
  }
  return out;
}

interface TaskGroup {
  taskId: string | null;
  focusMs: number;
  blocks: number;
  latest: Session;
}

function addToGroups(
  groups: Map<string | null, TaskGroup>,
  session: Session,
): void {
  const blocks = session.mode === "stopwatch" ? 0 : 1;
  const group = groups.get(session.taskId);
  if (!group) {
    groups.set(session.taskId, {
      taskId: session.taskId,
      focusMs: focusMs(session),
      blocks,
      latest: session,
    });
    return;
  }
  group.focusMs += focusMs(session);
  group.blocks += blocks;
  if (session.startedAt >= group.latest.startedAt) group.latest = session;
}

function groupTitle(group: TaskGroup): string {
  if (group.taskId === null) return UNTITLED_TASK;
  return group.latest.taskTitle ?? UNTITLED_TASK;
}

export function focusByTask(
  sessions: Session[],
  dayStart: number,
  dayEnd: number,
): TaskFocus[] {
  const groups = new Map<string | null, TaskGroup>();
  for (const session of sessions) {
    if (session.phase !== "work") continue;
    if (!startedWithin(session, dayStart, dayEnd)) continue;
    addToGroups(groups, session);
  }
  return [...groups.values()]
    .map((group) => ({
      taskId: group.taskId,
      title: groupTitle(group),
      focusMs: group.focusMs,
      blocks: group.blocks,
    }))
    .sort(
      (first, second) =>
        second.focusMs - first.focusMs ||
        first.title.localeCompare(second.title),
    );
}
