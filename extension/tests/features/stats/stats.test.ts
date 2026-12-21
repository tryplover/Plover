import { describe, expect, it } from "vitest";
import {
  clockLabel,
  cycleRangeLabel,
  cycleTaskTitles,
  cycleKeyOf,
  groupCycles,
} from "@/features/stats/cycles";
import { toCsv } from "@/features/stats/export-csv";
import { focusMs } from "@/features/stats/session";
import {
  dailyFocus,
  focusByTask,
  rangeStart,
  summarize,
} from "@/features/stats/stats";
import {
  inProgressTasks,
  paginate,
  vaultSearch,
} from "@/features/tasks/search";
import type { Session, Task } from "@/shared/types";

const MIN = 60_000;
// Wednesday 2026-11-11 10:00 local
const NOW = new Date(2026, 10, 11, 10, 0).getTime();
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 10, day, hour, minute).getTime();

function session(over: Partial<Session> & { id: string }): Session {
  return {
    taskId: null,
    phase: "work",
    startedAt: at(11, 9),
    endedAt: at(11, 9, 25),
    completed: true,
    ...over,
  };
}

const task = (
  id: string,
  doneAt: number | null,
  steps: string[] = [],
): Task => ({
  id,
  title: id,
  steps: steps.map((title, index) => ({
    id: `${id}-${index}`,
    title,
    done: false,
  })),
  createdAt: 0,
  doneAt,
});

describe("focusMs", () => {
  it("is zero for breaks and excludes pauses for work", () => {
    expect(focusMs(session({ id: "b", phase: "shortBreak" }))).toBe(0);
    expect(focusMs(session({ id: "w", pausedMs: 5 * MIN }))).toBe(20 * MIN);
    expect(focusMs(session({ id: "x", pausedMs: 99 * MIN }))).toBe(0);
  });
});

describe("rangeStart", () => {
  it("computes local day and Monday-start week", () => {
    expect(rangeStart("today", NOW)).toBe(at(11, 0));
    expect(rangeStart("week", NOW)).toBe(at(9, 0));
    expect(rangeStart("all", NOW)).toBe(0);
  });

  it("treats Sunday as the end of the week", () => {
    expect(rangeStart("week", at(15, 12))).toBe(at(9, 0));
    expect(rangeStart("week", at(9, 12))).toBe(at(9, 0));
  });
});

describe("summarize", () => {
  const sessions = [
    session({ id: "a", cycleId: "c1" }),
    session({
      id: "b",
      cycleId: "c1",
      phase: "shortBreak",
      startedAt: at(11, 9, 26),
    }),
    session({
      id: "c",
      cycleId: "c1",
      phase: "longBreak",
      startedAt: at(11, 9, 40),
    }),
    session({ id: "d", cycleId: "c2", completed: false, pausedMs: 5 * MIN }),
    session({ id: "e", startedAt: at(2, 9), endedAt: at(2, 10) }),
    session({ id: "f", cycleId: "c3", phase: "shortBreak" }),
  ];
  const tasks = [task("t1", at(11, 9)), task("t2", at(2, 9)), task("t3", null)];

  it("counts sessions, cycles with work and tasks in range", () => {
    expect(summarize(sessions, tasks, at(9, 0), at(12, 0))).toEqual({
      focusMs: 45 * MIN,
      pomodoros: 1,
      shortBreaks: 2,
      longBreaks: 1,
      cycles: 2,
      tasksDone: 1,
    });
  });

  it("counts work on unfinished tasks toward all-time blocks and focus", () => {
    const open = [session({ id: "x", taskId: "open" })];
    expect(
      summarize(open, [task("open", null)], 0, Number.POSITIVE_INFINITY),
    ).toMatchObject({ pomodoros: 1, focusMs: 25 * MIN, tasksDone: 0 });
  });

  it("counts everything for all time", () => {
    const all = summarize(sessions, tasks, 0, Infinity);
    expect(all.cycles).toBe(3);
    expect(all.tasksDone).toBe(2);
  });
});

describe("dailyFocus", () => {
  it("returns oldest-first days with focus and pomodoros", () => {
    const days = dailyFocus(
      [
        session({ id: "a" }),
        session({
          id: "b",
          startedAt: at(10, 9),
          endedAt: at(10, 9, 10),
          completed: false,
        }),
        session({ id: "c", phase: "shortBreak" }),
      ],
      NOW,
    );
    expect(days).toHaveLength(7);
    expect(days[0]?.dayStart).toBe(at(5, 0));
    expect(days[6]?.dayStart).toBe(at(11, 0));
    expect(days[6]?.dayEnd).toBe(at(12, 0));
    for (let index = 0; index < 6; index++)
      expect(days[index]?.dayEnd).toBe(days[index + 1]?.dayStart);
    expect(days[6]).toMatchObject({ focusMs: 25 * MIN, pomodoros: 1 });
    expect(days[5]).toMatchObject({ focusMs: 10 * MIN, pomodoros: 0 });
    expect(days[0]?.focusMs).toBe(0);
    expect(days[6]?.label).toBe(
      new Date(at(11, 0)).toLocaleDateString(undefined, { weekday: "short" }),
    );
  });
});

describe("groupCycles", () => {
  it("groups by cycle id, newest first, with ordered segments", () => {
    const cycles = groupCycles([
      session({
        id: "b",
        cycleId: "c1",
        phase: "shortBreak",
        startedAt: at(11, 9, 25),
        endedAt: at(11, 9, 30),
      }),
      session({ id: "a", cycleId: "c1", taskTitle: "Report" }),
      session({ id: "old", startedAt: at(2, 9), endedAt: at(2, 9, 25) }),
    ]);
    expect(cycles.map((cycle) => cycle.id)).toEqual(["c1", "old"]);
    expect(cycles[0]).toMatchObject({
      startedAt: at(11, 9),
      endedAt: at(11, 9, 30),
      focusMs: 25 * MIN,
      pomodoros: 1,
      breaks: 1,
    });
    expect(cycles[0]?.segments.map((segment) => segment.id)).toEqual([
      "a",
      "b",
    ]);
    expect(cycleTaskTitles(cycles[0] as never)).toEqual(["Report"]);
    expect(cycleTaskTitles(cycles[1] as never)).toEqual(["Untitled task"]);
  });
});

describe("a cycle ends at its long break", () => {
  const sittings = (): Session[] => {
    const rows: Session[] = [];
    for (let block = 0; block < 9; block++) {
      const long = block % 4 === 3;
      rows.push(
        session({
          id: `w${block}`,
          cycleId: "one",
          startedAt: at(11, 1, block * 2),
          endedAt: at(11, 1, block * 2) + MIN,
        }),
        session({
          id: `b${block}`,
          cycleId: "one",
          phase: long ? "longBreak" : "shortBreak",
          startedAt: at(11, 1, block * 2) + MIN,
          endedAt: at(11, 1, block * 2 + 2),
        }),
      );
    }
    return rows;
  };

  it("splits one stored cycleId at each long break", () => {
    const cycles = groupCycles(sittings());
    expect(cycles).toHaveLength(3);
    expect(cycles.map((cycle) => cycle.pomodoros)).toEqual([1, 4, 4]);
    expect(cycles.at(-1)?.segments.at(-1)?.phase).toBe("longBreak");
    expect(new Set(cycles.map((cycle) => cycle.id)).size).toBe(3);
  });

  it("counts the split cycles and gives the CSV distinct cycle_ids", () => {
    const rows = sittings();
    expect(summarize(rows, [], at(11, 0), at(12, 0)).cycles).toBe(3);
    const ids = toCsv(rows)
      .split("\n")
      .slice(1)
      .map((line) => line.split(",")[0]);
    expect(new Set(ids).size).toBe(3);
    expect(cycleKeyOf(rows)(rows[0] as Session)).toBe("one");
  });

  it("leaves a cycle with no long break unchanged", () => {
    const rows = sittings().slice(0, 6);
    expect(groupCycles(rows)).toHaveLength(1);
    expect(groupCycles(rows)[0]?.id).toBe("one");
  });
});

describe("toCsv", () => {
  it("writes a header, ISO times and quotes special fields", () => {
    const csv = toCsv([
      session({
        id: "a",
        cycleId: "c1",
        taskTitle: 'Say "hi", ok',
        pausedMs: 1000,
        skipped: true,
      }),
      session({ id: "b", taskTitle: "multi\nline", completed: false }),
    ]).split("\n");
    expect(csv[0]).toBe(
      "cycle_id,phase,task,started_at,ended_at,paused_ms,completed,skipped",
    );
    expect(csv[1]).toBe(
      `c1,work,"Say ""hi"", ok",${new Date(at(11, 9)).toISOString()},${new Date(at(11, 9, 25)).toISOString()},1000,true,true`,
    );
    expect(csv[2]).toBe(`b,work,"multi`);
    expect(csv[3]).toBe(
      `line",${new Date(at(11, 9)).toISOString()},${new Date(at(11, 9, 25)).toISOString()},0,false,false`,
    );
  });
});

describe("vaultSearch", () => {
  const tasks = [
    task("Write Report", 1, ["outline"]),
    task("Email", 2, ["Draft REPORT intro"]),
    task("Other", 3, ["x"]),
    task("Open report", null),
  ];

  it("matches titles and steps case-insensitively among done tasks", () => {
    expect(vaultSearch(tasks, "report").map((found) => found.id)).toEqual([
      "Write Report",
      "Email",
    ]);
  });

  it("returns all done tasks for an empty query", () => {
    expect(vaultSearch(tasks, "").map((found) => found.id)).toEqual([
      "Write Report",
      "Email",
      "Other",
    ]);
  });
});

describe("inProgressTasks", () => {
  const open = (
    id: string,
    over: Partial<Task> = {},
    steps: string[] = [],
  ): Task => ({ ...task(id, null, steps), ...over });

  it("lists only open tasks, parked included, most recently active first", () => {
    const tasks = [
      open("old", { createdAt: 10 }),
      open("recent", { createdAt: 1, lastActiveAt: 50 }),
      open("parked", {
        createdAt: 2,
        lastActiveAt: 30,
        parked: { remainingMs: 1, blocksCompleted: 0, parkedAt: 30 },
      }),
      task("done", 99),
    ];
    expect(inProgressTasks(tasks, "").map((found) => found.id)).toEqual([
      "recent",
      "parked",
      "old",
    ]);
  });

  it("filters by title or step text like vaultSearch", () => {
    const tasks = [
      open("Write Report"),
      open("Email", {}, ["Draft REPORT intro"]),
      open("Other", {}, ["x"]),
      task("Done report", 5),
    ];
    expect(inProgressTasks(tasks, " report ").map((found) => found.id)).toEqual(
      ["Write Report", "Email"],
    );
    expect(inProgressTasks(tasks, "nope")).toEqual([]);
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 23 }, (_, index) => index);
  it("returns one page of items and the page count", () => {
    expect(paginate(items, 2, 10)).toEqual({
      items: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
      page: 2,
      pages: 3,
    });
    expect(paginate(items, 3, 10).items).toEqual([20, 21, 22]);
  });
  it("clamps out-of-range pages and treats an empty list as one page", () => {
    expect(paginate(items, 9, 10).page).toBe(3);
    expect(paginate(items, 0, 10).page).toBe(1);
    expect(paginate([], 1, 10)).toEqual({ items: [], page: 1, pages: 1 });
  });
});

function workBlock(
  block: {
    id: string;
    taskId: string | null;
    startHour: number;
    minutes: number;
  },
  over: Partial<Session>,
) {
  return session({
    id: block.id,
    taskId: block.taskId,
    startedAt: at(11, block.startHour),
    endedAt: at(11, block.startHour) + block.minutes * MIN,
    ...over,
  });
}

describe("focusByTask", () => {
  const dayStart = at(11, 0);
  const dayEnd = at(12, 0);
  const work = (
    id: string,
    taskId: string | null,
    [startHour, minutes]: [number, number],
    over: Partial<Session> = {},
  ) => workBlock({ id, taskId, startHour, minutes }, over);

  it("groups work blocks by task with focus time and block count, most focus first", () => {
    const sessions = [
      work("a1", "t1", [9, 25], { taskTitle: "Write report" }),
      work("a2", "t1", [10, 25], { taskTitle: "Write report" }),
      work("b1", "t2", [11, 25], { taskTitle: "Email" }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)).toEqual([
      { taskId: "t1", title: "Write report", focusMs: 50 * MIN, blocks: 2 },
      { taskId: "t2", title: "Email", focusMs: 25 * MIN, blocks: 1 },
    ]);
  });

  it("counts cut-short blocks and excludes breaks and other days", () => {
    const sessions = [
      work("a1", "t1", [9, 12], { taskTitle: "Write", completed: false }),
      work("a2", "t1", [10, 25], { taskTitle: "Write" }),
      session({
        id: "brk",
        taskId: "t1",
        phase: "shortBreak",
        startedAt: at(11, 11),
        endedAt: at(11, 11, 5),
      }),
      session({
        id: "yesterday",
        taskId: "t1",
        startedAt: at(10, 9),
        endedAt: at(10, 9, 25),
        taskTitle: "Write",
      }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)).toEqual([
      { taskId: "t1", title: "Write", focusMs: 37 * MIN, blocks: 2 },
    ]);
  });

  it("adds stopwatch time to focus without counting it as a block", () => {
    const sessions = [
      work("a1", "t1", [9, 25], { taskTitle: "Write" }),
      work("w1", "t1", [10, 40], { taskTitle: "Write", mode: "stopwatch" }),
      work("w2", "t2", [11, 15], { taskTitle: "Read", mode: "stopwatch" }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)).toEqual([
      { taskId: "t1", title: "Write", focusMs: 65 * MIN, blocks: 1 },
      { taskId: "t2", title: "Read", focusMs: 15 * MIN, blocks: 0 },
    ]);
  });

  it("excludes paused time from focus", () => {
    const sessions = [
      work("a1", "t1", [9, 25], { taskTitle: "Write", pausedMs: 5 * MIN }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)).toEqual([
      { taskId: "t1", title: "Write", focusMs: 20 * MIN, blocks: 1 },
    ]);
  });

  it("groups sessions without a task into one Untitled task row", () => {
    const sessions = [
      work("n1", null, [9, 25]),
      work("n2", null, [10, 10], { taskTitle: null }),
      work("t1", "t1", [11, 30], { taskTitle: "Write" }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)).toEqual([
      { taskId: null, title: "Untitled task", focusMs: 35 * MIN, blocks: 2 },
      { taskId: "t1", title: "Write", focusMs: 30 * MIN, blocks: 1 },
    ]);
  });

  it("uses the most recent session's title for a task", () => {
    const sessions = [
      work("old", "t1", [9, 25], { taskTitle: "Old name" }),
      work("new", "t1", [10, 25], { taskTitle: "New name" }),
    ];
    expect(focusByTask(sessions, dayStart, dayEnd)[0]?.title).toBe("New name");
  });

  it("breaks focus ties by title and returns nothing for an empty day", () => {
    const sessions = [
      work("b", "tb", [9, 25], { taskTitle: "Beta" }),
      work("a", "ta", [10, 25], { taskTitle: "Alpha" }),
    ];
    expect(
      focusByTask(sessions, dayStart, dayEnd).map((row) => row.title),
    ).toEqual(["Alpha", "Beta"]);
    expect(focusByTask([], dayStart, dayEnd)).toEqual([]);
  });
});

describe("cycleRangeLabel", () => {
  const dateOf = (ms: number) =>
    new Date(ms).toLocaleDateString(undefined, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  const timeOf = (ms: number) =>
    new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  it("shows one date and a time range within the same day", () => {
    const start = at(11, 13, 8);
    const end = at(11, 13, 55);
    expect(cycleRangeLabel(start, end)).toBe(
      `${dateOf(start)} · ${timeOf(start)}–${timeOf(end)}`,
    );
  });

  it("shows both dates when the cycle spans several days", () => {
    const start = at(13, 13, 8);
    const end = at(16, 13, 55);
    expect(cycleRangeLabel(start, end)).toBe(
      `${dateOf(start)}, ${timeOf(start)} – ${dateOf(end)}, ${timeOf(end)}`,
    );
  });

  it("shows both dates for a cycle that crosses midnight by a few minutes", () => {
    const start = at(11, 23, 58);
    const end = at(12, 0, 3);
    expect(cycleRangeLabel(start, end)).toBe(
      `${dateOf(start)}, ${timeOf(start)} – ${dateOf(end)}, ${timeOf(end)}`,
    );
  });
});

describe("clockLabel", () => {
  it("formats a time of day with the locale default", () => {
    expect(clockLabel(at(11, 13, 5))).toBe(
      new Date(at(11, 13, 5)).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
    );
  });
});
