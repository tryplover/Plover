import { expect, it } from "vitest";
import type { Session, Task } from "@/shared/types";
import { insights } from "@/features/stats/insights";
import { addDays } from "@/features/stats/days";

const today = new Date(2026, 0, 7).getTime();
function work(day: number, minutes = 25, hour = 9): Session {
  const start = new Date(2026, 0, day, hour).getTime();
  return {
    id: String(start),
    startedAt: start,
    endedAt: start + minutes * 60000,
    phase: "work",
    completed: true,
    taskTitle: "Notes",
    taskId: "notes",
  };
}
it("compares full Monday weeks across years and excludes this week", () => {
  const done = {
    id: "a",
    title: "A",
    createdAt: 1,
    steps: [],
    doneAt: work(4).startedAt,
  } satisfies Task;
  const data = insights({
    plan: "paid",
    sessions: [work(-3), work(-2, 10), work(4), work(5), work(7)],
    tasks: [done],
    now: today,
  });
  expect(data.weeks.map((week) => week.focusMs / 60000)).toEqual([
    0, 0, 25, 35,
  ]);
  expect(data.weeks.at(-1)?.tasksDone).toBe(1);
  expect(data.days).toHaveLength(28);
  expect(data.days.at(-1)?.focusMs).toBe(25 * 60000);
});
it("excludes breaks, pauses and future days, and counts partial work", () => {
  const data = insights({
    plan: "paid",
    sessions: [
      { ...work(5), phase: "longBreak" },
      { ...work(6), pausedMs: 60000 * 5, completed: false },
      work(8),
    ],
    tasks: [],
    now: today,
  });
  expect(data.totalMs).toBe(20 * 60000);
  expect(data.topTasks[0]?.focusMs).toBe(data.totalMs);
  expect(data.streak).toBe(1);
  expect(data.peakHour).toBeNull();
});
it("counts continuous local dates through yesterday, including older history", () => {
  const runs = Array.from({ length: 32 }, (_, index) => work(6 - index));
  const data = insights({
    plan: "paid",
    sessions: [...runs, work(6, 10, 11)],
    tasks: [],
    now: today,
  });
  expect(data.streak).toBe(32);
  expect(data.activeDays).toBe(27);
  expect(data.peakHour).toBe(9);
  expect(data.bestDay?.focusMs).toBe(35 * 60000);
  expect(
    insights({
      plan: "paid",
      sessions: [...runs, work(7)],
      tasks: [],
      now: today,
    }).streak,
  ).toBe(33);
  expect(
    insights({ plan: "paid", sessions: [work(4)], tasks: [], now: today })
      .streak,
  ).toBe(0);
});
it("keeps empty history and tied start hours neutral", () => {
  const empty = insights({ plan: "paid", sessions: [], tasks: [], now: today });
  expect(empty.bestDay).toBeUndefined();
  expect(empty.activeDays).toBe(0);
  expect(empty.peakHour).toBeNull();
  expect(
    insights({
      plan: "paid",
      sessions: [work(1), work(2), work(3, 25, 10), work(4, 25, 10)],
      tasks: [],
      now: today,
    }).peakHour,
  ).toBeNull();
});
it("uses calendar midnights around clock changes", () => {
  expect(addDays(new Date(2026, 2, 8, 18).getTime(), 1)).toBe(
    new Date(2026, 2, 9).getTime(),
  );
  expect(addDays(new Date(2026, 10, 1, 18).getTime(), -1)).toBe(
    new Date(2026, 9, 31).getTime(),
  );
});

it("cuts off free aggregates, streaks and earlier pages at local midnight", () => {
  const older = { ...work(0, 60), taskId: "old", taskTitle: "Hidden" };
  const current = Array.from({ length: 7 }, (_, index) =>
    work(index + 1, 25, 0),
  );
  const data = insights({
    plan: "free",
    sessions: [older, ...current],
    tasks: [],
    now: today,
    page: 5,
  });
  expect(data.days).toHaveLength(7);
  expect(data.days[0]?.dayStart).toBe(work(1, 25, 0).startedAt);
  expect(data.totalMs).toBe(175 * 60000);
  expect(data.streak).toBe(7);
  expect(data.weeks).toEqual([]);
  expect(data.hasEarlier).toBe(true);
  expect(JSON.stringify(data)).not.toContain("Hidden");
  expect(
    insights({ plan: "free", sessions: current, tasks: [], now: today })
      .hasEarlier,
  ).toBe(false);
});
it("lets paid users reach sessions older than the initial calendar", () => {
  const sessions = [work(-65), work(6)];
  const first = insights({ plan: "paid", sessions, tasks: [], now: today });
  expect(first.hasEarlier).toBe(true);
  const older = insights({
    plan: "paid",
    sessions,
    tasks: [],
    now: today,
    page: 2,
  });
  expect(older.hasEarlier).toBe(false);
  expect(older.totalMs).toBe(25 * 60000);
  expect(
    older.days.some((day) => day.dayStart === work(-65, 25, 0).startedAt),
  ).toBe(true);
  expect(
    insights({ plan: "free", sessions: [work(-65)], tasks: [], now: today })
      .totalMs,
  ).toBe(0);
});
it("groups top tasks by title, ignoring case and spacing, newest spelling", () => {
  const first = { ...work(5), taskId: "a", taskTitle: "write  report" };
  const second = { ...work(6), taskId: "b", taskTitle: " Write Report " };
  const third = { ...work(4, 50), taskId: "c", taskTitle: "Email" };
  const loose = { ...work(3, 5), taskId: null, taskTitle: null };
  const data = insights({
    plan: "paid",
    sessions: [first, second, third, loose],
    tasks: [],
    now: today,
  });
  expect(
    data.topTasks.map((top) => [top.title, top.focusMs / 60000, top.taskId]),
  ).toEqual([
    ["Email", 50, "c"],
    ["Write Report", 50, "b"],
    ["Untitled task", 5, null],
  ]);
});
