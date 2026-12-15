import { expect, it } from "vitest";
import type { Session, Task } from "@/shared/types";
import { insights, dayOffset } from "@/features/stats/insights";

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
  const data = insights(
    [work(-3), work(-2, 10), work(4), work(5), work(7)],
    [done],
    today,
  );
  expect(data.weeks.map((w) => w.focusMs / 60000)).toEqual([0, 0, 25, 35]);
  expect(data.weeks.at(-1)?.tasksDone).toBe(1);
  expect(data.days).toHaveLength(28);
  expect(data.days.at(-1)?.focusMs).toBe(25 * 60000);
});
it("excludes breaks, pauses and future days, and counts partial work", () => {
  const data = insights(
    [
      { ...work(5), phase: "longBreak" },
      { ...work(6), pausedMs: 60000 * 5, completed: false },
      work(8),
    ],
    [],
    today,
  );
  expect(data.totalMs).toBe(20 * 60000);
  expect(data.topTasks[0]?.focusMs).toBe(data.totalMs);
  expect(data.streak).toBe(1);
  expect(data.peakHour).toBeNull();
});
it("counts continuous local dates through yesterday, including older history", () => {
  const runs = Array.from({ length: 32 }, (_, i) => work(6 - i));
  const data = insights([...runs, work(6, 10, 11)], [], today);
  expect(data.streak).toBe(32);
  expect(data.activeDays).toBe(27);
  expect(data.peakHour).toBe(9);
  expect(data.bestDay?.focusMs).toBe(35 * 60000);
  expect(insights([...runs, work(7)], [], today).streak).toBe(33);
  expect(insights([work(4)], [], today).streak).toBe(0);
});
it("keeps empty history and tied start hours neutral", () => {
  const empty = insights([], [], today);
  expect(empty.bestDay).toBeUndefined();
  expect(empty.activeDays).toBe(0);
  expect(empty.peakHour).toBeNull();
  expect(
    insights([work(1), work(2), work(3, 25, 10), work(4, 25, 10)], [], today)
      .peakHour,
  ).toBeNull();
});
it("uses calendar midnights around clock changes", () => {
  expect(dayOffset(new Date(2026, 2, 8, 18).getTime(), 1)).toBe(
    new Date(2026, 2, 9).getTime(),
  );
  expect(dayOffset(new Date(2026, 10, 1, 18).getTime(), -1)).toBe(
    new Date(2026, 9, 31).getTime(),
  );
});
