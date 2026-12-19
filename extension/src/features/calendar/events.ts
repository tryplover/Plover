import { isRecord } from "@/shared/parse";
import type { CalendarEvent } from "@/shared/types";

function toMs(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : ms;
}

function whenOf(raw: unknown): { ms: number | null; date: boolean } {
  if (!isRecord(raw)) return { ms: null, date: false };
  return {
    ms: toMs(raw.dateTime ?? raw.date),
    date: typeof raw.date === "string",
  };
}

function titleOf(summary: unknown): string {
  return typeof summary === "string" && summary ? summary : "(no title)";
}

function parseEvent(raw: unknown): CalendarEvent | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  if (raw.status === "cancelled") return null;
  const start = whenOf(raw.start);
  const end = whenOf(raw.end);
  if (start.ms === null || end.ms === null) return null;
  return {
    id: raw.id,
    title: titleOf(raw.summary),
    start: start.ms,
    end: end.ms,
    allDay: start.date,
  };
}

export function parseEvents(json: unknown): CalendarEvent[] {
  const items = isRecord(json) ? json.items : undefined;
  if (!Array.isArray(items)) return [];
  const list: unknown[] = items;
  return list.flatMap((raw) => parseEvent(raw) ?? []);
}

export function nextEvent(
  events: CalendarEvent[],
  nowMs: number,
): CalendarEvent | null {
  return events.find((event) => !event.allDay && event.end > nowMs) ?? null;
}

export function conflictDuring(
  events: CalendarEvent[],
  startMs: number,
  endMs: number,
): CalendarEvent | null {
  return (
    events.find(
      (event) => !event.allDay && event.start > startMs && event.start < endMs,
    ) ?? null
  );
}

export function nextUpcoming(
  events: CalendarEvent[],
  nowMs: number,
): CalendarEvent | null {
  return events.find((event) => !event.allDay && event.start > nowMs) ?? null;
}

export function nextHeadsUpEvent(
  events: CalendarEvent[],
  nowMs: number,
  headsUpMs: number,
): CalendarEvent | null {
  let earliest: CalendarEvent | null = null;
  for (const event of events) {
    if (event.allDay || event.start - headsUpMs <= nowMs) continue;
    if (!earliest || event.start < earliest.start) earliest = event;
  }
  return earliest;
}

export function breakRunsInto(
  events: CalendarEvent[],
  breakStartedAt: number,
  breakEndsAt: number,
): CalendarEvent | null {
  return (
    events.find(
      (event) =>
        !event.allDay &&
        event.start >= breakStartedAt &&
        event.start < breakEndsAt,
    ) ?? null
  );
}

const MIN_MS = 60_000;

export function shortenTarget(
  event: CalendarEvent,
  nowMs: number,
): number | null {
  const endBy = event.start - MIN_MS;
  return endBy - nowMs >= MIN_MS ? endBy : null;
}

export function shortenMinutes(
  event: CalendarEvent,
  nowMs: number,
): number | null {
  const endBy = shortenTarget(event, nowMs);
  return endBy === null ? null : Math.floor((endBy - nowMs) / MIN_MS);
}

export function resolveShorten(
  event: CalendarEvent,
  nowMs: number,
): { endBy: number } | { tooClose: true } {
  const endBy = shortenTarget(event, nowMs);
  return endBy === null ? { tooClose: true } : { endBy };
}

export function calendarHintVisible(
  connected: boolean,
  dismissed: boolean,
): boolean {
  return !connected && !dismissed;
}
