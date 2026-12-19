import { describe, expect, it } from "vitest";
import {
  breakRunsInto,
  calendarHintVisible,
  conflictDuring,
  nextEvent,
  nextUpcoming,
  parseEvents,
  resolveShorten,
  shortenMinutes,
  shortenTarget,
} from "@/features/calendar/events";

const MIN = 60_000;
const T0 = Date.parse("2026-10-26T15:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();

const timed = (id: string, start: number, end: number, summary?: string) => ({
  id,
  summary,
  status: "confirmed",
  start: { dateTime: iso(start) },
  end: { dateTime: iso(end) },
});

describe("parseEvents", () => {
  it("parses timed events and falls back to a placeholder title", () => {
    const events = parseEvents({
      items: [
        timed("a", T0 + MIN, T0 + 2 * MIN, "Stand-up"),
        timed("b", T0 + 3 * MIN, T0 + 4 * MIN),
      ],
    });
    expect(events).toEqual([
      {
        id: "a",
        title: "Stand-up",
        start: T0 + MIN,
        end: T0 + 2 * MIN,
        allDay: false,
      },
      {
        id: "b",
        title: "(no title)",
        start: T0 + 3 * MIN,
        end: T0 + 4 * MIN,
        allDay: false,
      },
    ]);
  });

  it("skips cancelled events and marks date-only events all-day", () => {
    const events = parseEvents({
      items: [
        { ...timed("x", T0, T0 + MIN, "Gone"), status: "cancelled" },
        {
          id: "d",
          summary: "Holiday",
          start: { date: "2026-10-27" },
          end: { date: "2026-10-28" },
        },
      ],
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: "d", allDay: true });
  });

  it("tolerates garbage input", () => {
    expect(parseEvents(null)).toEqual([]);
    expect(parseEvents({ items: "nope" })).toEqual([]);
    expect(parseEvents({ items: [{ id: 1 }, { id: "q" }] })).toEqual([]);
  });

  it("drops events with malformed times and keeps the valid ones", () => {
    const events = parseEvents({
      items: [
        null,
        "x",
        { id: "bad", start: "soon", end: { dateTime: iso(T0) } },
        { id: "nan", start: { dateTime: "never" }, end: { dateTime: iso(T0) } },
        { id: "num", start: { dateTime: 5 }, end: { dateTime: 6 } },
        timed("ok", T0, T0 + MIN, "Fine"),
      ],
    });
    expect(events.map((event) => event.id)).toEqual(["ok"]);
  });

  it("falls back to the placeholder for a non-string summary", () => {
    const [event] = parseEvents({
      items: [{ ...timed("a", T0, T0 + MIN), summary: { text: "x" } }],
    });
    expect(event?.title).toBe("(no title)");
  });
});

describe("nextEvent / conflictDuring", () => {
  const allDay = {
    id: "ad",
    title: "Holiday",
    start: T0 - 60 * MIN,
    end: T0 + 600 * MIN,
    allDay: true,
  };
  const ev = (id: string, start: number, end: number) => ({
    id,
    title: id,
    start,
    end,
    allDay: false,
  });

  it("never returns an all-day event", () => {
    expect(nextEvent([allDay], T0)).toBeNull();
    expect(conflictDuring([allDay], T0, T0 + 25 * MIN)).toBeNull();
  });

  it("nextEvent returns the first timed event not yet ended", () => {
    const past = ev("past", T0 - 30 * MIN, T0 - 10 * MIN);
    const running = ev("running", T0 - 5 * MIN, T0 + 5 * MIN);
    const later = ev("later", T0 + 40 * MIN, T0 + 70 * MIN);
    expect(nextEvent([allDay, past, running, later], T0)?.id).toBe("running");
    expect(nextEvent([allDay, past, later], T0)?.id).toBe("later");
    expect(nextEvent([past], T0)).toBeNull();
  });

  it("conflict needs a start strictly inside the window", () => {
    const end = T0 + 25 * MIN;
    expect(conflictDuring([ev("at-end", end, end + MIN)], T0, end)).toBeNull();
    expect(conflictDuring([ev("at-start", T0, end)], T0, end)).toBeNull();
    expect(
      conflictDuring([ev("inside", T0 + 10 * MIN, end + MIN)], T0, end)?.id,
    ).toBe("inside");
  });
});

describe("nextUpcoming / shortenTarget", () => {
  const ev = (id: string, start: number, end: number) => ({
    id,
    title: id,
    start,
    end,
    allDay: false,
  });

  it("nextUpcoming skips in-progress events", () => {
    const running = ev("run", T0 - 5 * MIN, T0 + 5 * MIN);
    const later = ev("later", T0 + 20 * MIN, T0 + 30 * MIN);
    expect(nextUpcoming([running, later], T0)?.id).toBe("later");
    expect(nextUpcoming([running], T0)).toBeNull();
  });

  it("shortenTarget needs at least a 1 minute block", () => {
    expect(shortenTarget(ev("a", T0 + 30 * MIN, T0 + 40 * MIN), T0)).toBe(
      T0 + 29 * MIN,
    );
    expect(shortenTarget(ev("b", T0 + 2 * MIN, T0 + 9 * MIN), T0)).toBe(
      T0 + MIN,
    );
    expect(shortenTarget(ev("c", T0 + 90_000, T0 + 9 * MIN), T0)).toBeNull();
    expect(shortenTarget(ev("d", T0 + 30_000, T0 + 9 * MIN), T0)).toBeNull();
  });
});

describe("shortenMinutes", () => {
  const ev = (id: string, start: number, end: number) => ({
    id,
    title: id,
    start,
    end,
    allDay: false,
  });

  it("is the whole minutes the shortened block would run", () => {
    expect(shortenMinutes(ev("a", T0 + 18 * MIN, T0 + 40 * MIN), T0)).toBe(17);
    expect(
      shortenMinutes(ev("b", T0 + 18 * MIN, T0 + 40 * MIN), T0 + 20_000),
    ).toBe(16);
    expect(shortenMinutes(ev("c", T0 + 2 * MIN, T0 + 9 * MIN), T0)).toBe(1);
  });

  it("is null when the event is too close to shorten", () => {
    expect(shortenMinutes(ev("d", T0 + 90_000, T0 + 9 * MIN), T0)).toBeNull();
  });
});

describe("resolveShorten", () => {
  const ev = {
    id: "m",
    title: "Meeting",
    start: T0 + 10 * MIN,
    end: T0 + 40 * MIN,
    allDay: false,
  };

  it("returns endBy while there is room", () => {
    expect(resolveShorten(ev, T0)).toEqual({ endBy: T0 + 9 * MIN });
  });

  it("reports tooClose for a click 30 s before the event", () => {
    expect(resolveShorten(ev, ev.start - 30_000)).toEqual({ tooClose: true });
  });
});

describe("breakRunsInto", () => {
  const ev = (id: string, start: number, allDay = false) => ({
    id,
    title: id,
    start,
    end: start + 30 * MIN,
    allDay,
  });

  it("returns null with no events", () => {
    expect(breakRunsInto([], T0, T0 + 5 * MIN)).toBeNull();
  });

  it("ignores all-day events", () => {
    expect(
      breakRunsInto([ev("d", T0 + MIN, true)], T0, T0 + 5 * MIN),
    ).toBeNull();
  });

  it("returns an event starting mid-break or exactly now", () => {
    expect(breakRunsInto([ev("a", T0 + 3 * MIN)], T0, T0 + 5 * MIN)?.id).toBe(
      "a",
    );
    expect(breakRunsInto([ev("n", T0)], T0, T0 + 5 * MIN)?.id).toBe("n");
  });

  it("excludes events starting at or after the break end, or already running", () => {
    expect(breakRunsInto([ev("e", T0 + 5 * MIN)], T0, T0 + 5 * MIN)).toBeNull();
    expect(breakRunsInto([ev("r", T0 - MIN)], T0, T0 + 5 * MIN)).toBeNull();
  });
});

describe("calendarHintVisible", () => {
  it("shows only while not connected and not dismissed", () => {
    expect(calendarHintVisible(false, false)).toBe(true);
    expect(calendarHintVisible(true, false)).toBe(false);
    expect(calendarHintVisible(false, true)).toBe(false);
  });
});
