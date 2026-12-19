import type { CalendarEvent } from "@/shared/types";

interface RawEvent {
  id?: unknown;
  summary?: unknown;
  status?: unknown;
  start?: { dateTime?: unknown; date?: unknown };
  end?: { dateTime?: unknown; date?: unknown };
}

function toMs(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : ms;
}

export function parseEvents(json: unknown): CalendarEvent[] {
  const items = (json as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  const out: CalendarEvent[] = [];
  for (const raw of items as RawEvent[]) {
    if (!raw || typeof raw.id !== "string" || raw.status === "cancelled") {
      continue;
    }
    const allDay = typeof raw.start?.date === "string";
    const start = toMs(raw.start?.dateTime ?? raw.start?.date);
    const end = toMs(raw.end?.dateTime ?? raw.end?.date);
    if (start === null || end === null) continue;
    out.push({
      id: raw.id,
      title:
        typeof raw.summary === "string" && raw.summary
          ? raw.summary
          : "(no title)",
      start,
      end,
      allDay,
    });
  }
  return out;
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
