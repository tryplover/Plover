import { describe, expect, it } from "vitest";
import {
  formatDuration,
  groupDoneByDay,
  lastWorkedLabel,
  taskStats,
} from "@/features/tasks/history";
import { makeSession, makeTask } from "../../support/factories";
import type { Session, Task } from "@/shared/types";

const MIN = 60_000;

const task = (id: string, doneAt: number | null): Task =>
  makeTask({ id, doneAt });

const session = (
  taskId: string | null,
  phase: Session["phase"],
  minutes: number,
  completed: boolean,
): Session =>
  makeSession({
    id: `${taskId}-${phase}-${minutes}-${completed}`,
    taskId,
    phase,
    startedAt: 1000,
    endedAt: 1000 + minutes * MIN,
    completed,
  });

describe("taskStats", () => {
  const sessions = [
    session("a", "work", 25, true),
    session("a", "work", 10, false),
    session("a", "shortBreak", 5, true),
    session("b", "work", 25, true),
    session(null, "work", 25, true),
  ];

  it("counts completed work blocks and sums all work time", () => {
    expect(taskStats(task("a", 1), sessions)).toEqual({
      blocks: 1,
      focusMs: 35 * MIN,
    });
  });

  it("subtracts paused time from focus time", () => {
    const paused = { ...session("p", "work", 25, true), pausedMs: 5 * MIN };
    expect(taskStats(task("p", 1), [paused])).toEqual({
      blocks: 1,
      focusMs: 20 * MIN,
    });
  });

  it("is zero for a task with no sessions", () => {
    expect(taskStats(task("z", 1), sessions)).toEqual({
      blocks: 0,
      focusMs: 0,
    });
  });

  it("clamps a negative-duration or skewed session to 0 instead of subtracting from focusMs", () => {
    const good = session("s", "work", 25, true);
    const skewed = { ...session("s", "work", 5, false), pausedMs: 10 * MIN };
    const reversed: Session = {
      ...session("s", "work", 0, false),
      startedAt: 10 * MIN,
      endedAt: 5 * MIN,
    };
    expect(taskStats(task("s", 1), [good, skewed, reversed])).toEqual({
      blocks: 1,
      focusMs: 25 * MIN,
    });
  });
});

describe("formatDuration", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration(45 * MIN)).toBe("45 m");
    expect(formatDuration(65 * MIN)).toBe("1 h 5 m");
    expect(formatDuration(120 * MIN)).toBe("2 h 0 m");
    expect(formatDuration(30_000)).toBe("0 m");
  });
});

describe("lastWorkedLabel", () => {
  const now = new Date(2026, 10, 8, 12).getTime();
  const at = (daysAgo: number, hour = 9) =>
    new Date(2026, 10, 8 - daysAgo, hour).getTime();
  const short = (ms: number, options: Intl.DateTimeFormatOptions) =>
    new Date(ms).toLocaleDateString(undefined, options);

  it("says today and yesterday by calendar day", () => {
    expect(lastWorkedLabel(at(0, 0), now)).toBe("today");
    expect(lastWorkedLabel(at(1, 23), now)).toBe("yesterday");
  });

  it("uses the weekday within 6 days", () => {
    expect(lastWorkedLabel(at(2), now)).toBe(
      short(at(2), { weekday: "short" }),
    );
    expect(lastWorkedLabel(at(6), now)).toBe(
      short(at(6), { weekday: "short" }),
    );
  });

  it("uses a short date after that, with the year when it differs", () => {
    expect(lastWorkedLabel(at(7), now)).toBe(
      short(at(7), { month: "short", day: "numeric" }),
    );
    const old = new Date(2025, 11, 1).getTime();
    expect(lastWorkedLabel(old, now)).toBe(
      short(old, { month: "short", day: "numeric", year: "numeric" }),
    );
  });
});

describe("groupDoneByDay", () => {
  const now = new Date(2026, 10, 8, 0, 30).getTime();
  const at = (
    year: number,
    month: number,
    day: number,
    { hour, minute = 0 }: { hour: number; minute?: number },
  ) => new Date(year, month, day, hour, minute).getTime();

  it("groups by local day across midnight, newest first", () => {
    const tasks = [
      task("yesterdayLate", at(2026, 10, 7, { hour: 23, minute: 59 })),
      task("todayEarly", at(2026, 10, 8, { hour: 0, minute: 1 })),
      task("yesterdayMorning", at(2026, 10, 7, { hour: 9 })),
      task("open", null),
      task("older", at(2026, 10, 5, { hour: 12 })),
    ];
    const groups = groupDoneByDay(tasks, now);
    expect(groups.map((group) => group.label)).toEqual([
      "Today",
      "Yesterday",
      new Date(2026, 10, 5).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    ]);
    expect(groups.map((group) => group.tasks.map((task) => task.id))).toEqual([
      ["todayEarly"],
      ["yesterdayLate", "yesterdayMorning"],
      ["older"],
    ]);
  });

  it("adds the year for other years", () => {
    const groups = groupDoneByDay(
      [task("old", at(2025, 11, 25, { hour: 12 }))],
      now,
    );
    expect(groups[0]?.label).toBe(
      new Date(2025, 11, 25).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    );
  });
});
