import type { Session } from "@/shared/types";
import { startOfDay } from "./days";
import { focusMs, isPomodoro, UNTITLED_TASK } from "./session";

export interface Cycle {
  id: string;
  startedAt: number;
  endedAt: number;
  focusMs: number;
  pomodoros: number;
  breaks: number;
  segments: Session[];
}

export function clockLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function dateLabel(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function cycleRangeLabel(startedAt: number, endedAt: number): string {
  if (startOfDay(startedAt) === startOfDay(endedAt)) {
    return `${dateLabel(startedAt)} · ${clockLabel(startedAt)}–${clockLabel(endedAt)}`;
  }
  return `${dateLabel(startedAt)}, ${clockLabel(startedAt)} – ${dateLabel(endedAt)}, ${clockLabel(endedAt)}`;
}

function byStart(first: Session, second: Session): number {
  return first.startedAt - second.startedAt;
}

export function cycleKeyOf(sessions: Session[]): (session: Session) => string {
  const stored = new Map<string, Session[]>();
  for (const session of sessions) {
    const id = session.cycleId ?? session.id;
    const list = stored.get(id);
    if (list) list.push(session);
    else stored.set(id, [session]);
  }
  const keys = new Map<string, string>();
  for (const [id, list] of stored) {
    let part = 1;
    for (const session of list.sort(byStart)) {
      keys.set(session.id, part === 1 ? id : `${id}-${part}`);
      if (session.phase === "longBreak") part += 1;
    }
  }
  return (session) => keys.get(session.id) ?? session.cycleId ?? session.id;
}

function sessionsByCycle(sessions: Session[]): Map<string, Session[]> {
  const keyOf = cycleKeyOf(sessions);
  const byId = new Map<string, Session[]>();
  for (const session of sessions) {
    const id = keyOf(session);
    const list = byId.get(id);
    if (list) list.push(session);
    else byId.set(id, [session]);
  }
  return byId;
}

function buildCycle(id: string, list: Session[]): Cycle {
  const segments = [...list].sort(byStart);
  return {
    id,
    startedAt: Math.min(...segments.map((segment) => segment.startedAt)),
    endedAt: Math.max(...segments.map((segment) => segment.endedAt)),
    focusMs: segments.reduce((sum, segment) => sum + focusMs(segment), 0),
    pomodoros: segments.filter(isPomodoro).length,
    breaks: segments.filter((segment) => segment.phase !== "work").length,
    segments,
  };
}

export function groupCycles(sessions: Session[]): Cycle[] {
  return [...sessionsByCycle(sessions)]
    .map(([id, list]) => buildCycle(id, list))
    .sort((first, second) => second.startedAt - first.startedAt);
}

export function cycleTaskTitles(cycle: Cycle): string[] {
  const titles = new Set<string>();
  for (const segment of cycle.segments) {
    if (segment.phase === "work")
      titles.add(segment.taskTitle ?? UNTITLED_TASK);
  }
  return [...titles];
}
