import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/auth/session", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/session")>()),
  isSignedIn: async () => true,
}));
import { dispatch } from "@/worker/controller";
import { registerTaskHandlers } from "@/features/tasks/worker";
import { registerTimerHandlers } from "@/features/timer/worker";
import { getLocal, setLocal } from "@/shared/storage";
import type { Task } from "@/shared/types";

const MIN = 60_000;

async function fireAlarm(name: string) {
  const alarm = await fakeBrowser.alarms.get(name);
  await fakeBrowser.alarms.onAlarm.trigger(
    alarm ?? { name, scheduledTime: Date.now(), persistAcrossSessions: false },
  );
}

async function run(task: Task) {
  await setLocal({ tasks: [task], activeTaskId: task.id });
  await dispatch({ type: "timer/start" });
  vi.setSystemTime(T0 + 5 * MIN);
}
const task: Task = {
  id: "t1",
  title: "Write essay",
  steps: [
    { id: "s1", title: "Outline", done: false },
    { id: "s2", title: "Draft", done: false },
  ],
  createdAt: T0,
  doneAt: null,
};

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  await setLocal({ plan: { plan: "paid", checkedAt: T0, trialEndsAt: null } });
  registerTaskHandlers();
  registerTimerHandlers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("task handlers", () => {
  it("saving or editing a task clears its own draft and no other", async () => {
    const { session } = fakeBrowser.storage;
    const taskDraft = { id: "t1", isNew: true, title: "Essay", steps: null };
    await session.set({ taskDraft });
    await dispatch({ type: "task/save", task: { ...task, id: "t2" } });
    expect(await session.get("taskDraft")).toEqual({ taskDraft });
    await dispatch({ type: "task/save", task });
    expect(await session.get("taskDraft")).toEqual({});
    await session.set({ taskDraft: { ...taskDraft, isNew: false } });
    await dispatch({
      type: "task/edit",
      taskId: "t1",
      title: "Essay",
      steps: [],
    });
    expect(await session.get("taskDraft")).toEqual({});
  });

  it("task/save upserts by id", async () => {
    await dispatch({ type: "task/save", task });
    await dispatch({
      type: "task/save",
      task: { ...task, title: "Write long essay" },
    });
    const tasks = await getLocal("tasks");
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.title).toBe("Write long essay");
  });

  it("task/setActive stores the id", async () => {
    await dispatch({ type: "task/setActive", taskId: "t1" });
    expect(await getLocal("activeTaskId")).toBe("t1");
  });

  it("step/toggle flips done and celebrates only when the task is finished", async () => {
    const toggle = async (stepId: string) => {
      await dispatch({ type: "step/toggle", taskId: "t1", stepId });
      return {
        steps: (await getLocal("tasks"))[0]?.steps.map((step) => step.done),
        celebrateUntil: (await getLocal("transient")).celebrateUntil,
      };
    };
    await setLocal({ tasks: [task] });
    expect(await toggle("s1")).toEqual({
      steps: [true, false],
      celebrateUntil: 0,
    });
    expect(await toggle("s2")).toEqual({
      steps: [true, true],
      celebrateUntil: T0 + 3000,
    });
    expect(await toggle("s2")).toEqual({
      steps: [true, false],
      celebrateUntil: 0,
    });
  });

  it("checkin/answer celebrates when the step finishes the task", async () => {
    await setLocal({ tasks: [task], activeTaskId: "t1" });
    await dispatch({ type: "checkin/answer", stepId: "s1" });
    expect((await getLocal("transient")).celebrateUntil).toBe(0);
    await dispatch({ type: "checkin/answer", stepId: "s2" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBe(T0);
    expect((await getLocal("transient")).celebrateUntil).toBe(T0 + 3000);
  });

  it("checkin/answer with a step marks it done and clears the flag", async () => {
    await setLocal({
      tasks: [task],
      activeTaskId: "t1",
      transient: {
        checkInPending: true,
        checkInTaskId: null,
        nudgeText: null,
        nudgeUntil: 0,
        celebrateUntil: 0,
        extendOffer: false,
        awaitingStart: false,
      },
    });
    await fakeBrowser.notifications.create("checkin", {
      type: "basic",
      iconUrl: "x",
      title: "a",
      message: "b",
    });
    await dispatch({ type: "checkin/answer", stepId: "s2" });
    expect((await getLocal("tasks"))[0]?.steps[1]?.done).toBe(true);
    expect((await getLocal("transient")).checkInPending).toBe(false);
    expect(fakeBrowser.notifications.getAllCreateOptions()).toEqual({});
  });

  it("checkin/answer with null only clears the flag", async () => {
    await setLocal({
      tasks: [task],
      activeTaskId: "t1",
      transient: {
        checkInPending: true,
        checkInTaskId: null,
        nudgeText: null,
        nudgeUntil: 0,
        celebrateUntil: 0,
        extendOffer: false,
        awaitingStart: false,
      },
    });
    await dispatch({ type: "checkin/answer", stepId: null });
    expect(
      (await getLocal("tasks"))[0]?.steps.every((step) => !step.done),
    ).toBe(true);
    expect((await getLocal("transient")).checkInPending).toBe(false);
  });

  it("park keeps the time left", async () => {
    await run(task);
    await dispatch({ type: "task/park" });
    const t1 = (await getLocal("tasks"))[0];
    expect(t1?.parked?.remainingMs).toBe(20 * MIN);
    expect(await getLocal("activeTaskId")).toBeNull();
    expect((await getLocal("timer")).phase).toBe("idle");
  });

  it("stop parks the active task", async () => {
    await run(task);
    await dispatch({ type: "timer/stop" });
    expect((await getLocal("tasks"))[0]?.parked?.remainingMs).toBe(20 * MIN);
    expect(await getLocal("activeTaskId")).toBeNull();
    expect((await getLocal("sessions"))[0]?.taskId).toBe("t1");
  });

  it("resume continues from the saved time and cycle", async () => {
    await setLocal({
      tasks: [
        {
          ...task,
          parked: { remainingMs: 18 * MIN, blocksCompleted: 2, parkedAt: T0 },
        },
      ],
    });
    await dispatch({ type: "task/resume", taskId: "t1" });
    const timer = await getLocal("timer");
    expect(timer.phaseEndsAt).toBe(T0 + 18 * MIN);
    expect(timer.blocksCompleted).toBe(2);
    const t1 = (await getLocal("tasks"))[0];
    expect(t1?.parked == null).toBe(true);
    expect(await getLocal("activeTaskId")).toBe("t1");
    expect(t1?.lastActiveAt).toBe(T0);
  });

  it("resume with an earlier endBy shortens the block", async () => {
    await setLocal({
      tasks: [
        {
          ...task,
          parked: { remainingMs: 18 * MIN, blocksCompleted: 2, parkedAt: T0 },
        },
      ],
    });
    await dispatch({ type: "task/resume", taskId: "t1", endBy: T0 + 10 * MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 10 * MIN);
  });

  it("resume parks the running task first", async () => {
    await run(task);
    await setLocal({
      tasks: [task, { ...task, id: "t2", title: "Other" }],
    });
    await dispatch({ type: "task/resume", taskId: "t2" });
    const tasks = await getLocal("tasks");
    expect(tasks.find((task) => task.id === "t1")?.parked?.remainingMs).toBe(
      20 * MIN,
    );
    expect(await getLocal("activeTaskId")).toBe("t2");
    expect((await getLocal("timer")).phase).toBe("work");
  });

  it("markDone on the active task stops the timer", async () => {
    await run(task);
    await dispatch({ type: "task/markDone", taskId: "t1" });
    const t1 = (await getLocal("tasks"))[0];
    expect(t1?.doneAt).toBe(T0 + 5 * MIN);
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(await getLocal("activeTaskId")).toBeNull();
    expect((await getLocal("transient")).celebrateUntil).toBe(
      T0 + 5 * MIN + 3000,
    );
  });

  it("markDone sets the celebration before the timer goes idle", async () => {
    await run(task);
    const atIdle: (number | undefined)[] = [];
    fakeBrowser.storage.onChanged.addListener(async (changes) => {
      if ("timer" in changes)
        atIdle.push((await getLocal("transient")).celebrateUntil);
    });
    await dispatch({ type: "task/markDone", taskId: "t1" });
    expect(atIdle[0]).toBe(T0 + 5 * MIN + 3000);
  });

  const parked = { remainingMs: 12 * MIN, blocksCompleted: 2, parkedAt: T0 };

  it("undoing Mark done brings a saved task back with its time", async () => {
    await setLocal({ tasks: [{ ...task, parked }] });
    await dispatch({ type: "task/markDone", taskId: "t1" });
    await dispatch({ type: "task/reopen", taskId: "t1" });
    expect((await getLocal("tasks"))[0]?.parked).toEqual(parked);
  });

  it("undoing Mark done brings a running task back with the time it had left", async () => {
    await run(task);
    await dispatch({ type: "task/markDone", taskId: "t1" });
    await dispatch({ type: "task/reopen", taskId: "t1" });
    expect((await getLocal("tasks"))[0]?.parked).toMatchObject({
      remainingMs: 20 * MIN,
      blocksCompleted: 0,
    });
  });

  it("reopen ends the celebration", async () => {
    await setLocal({ tasks: [task] });
    await dispatch({ type: "task/markDone", taskId: "t1" });
    await dispatch({ type: "task/reopen", taskId: "t1" });
    expect((await getLocal("transient")).celebrateUntil).toBe(0);
  });

  it("reopen clears doneAt and bumps lastActiveAt without touching the timer", async () => {
    await setLocal({ tasks: [{ ...task, doneAt: T0 }] });
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "task/reopen", taskId: "t1" });
    const t1 = (await getLocal("tasks"))[0];
    expect(t1?.doneAt).toBeNull();
    expect(t1?.lastActiveAt).toBe(T0 + MIN);
    expect((await getLocal("timer")).phase).toBe("idle");
  });

  it("delete on the active task stops the timer", async () => {
    await run(task);
    await dispatch({ type: "task/delete", taskId: "t1" });
    expect(await getLocal("tasks")).toEqual([]);
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(await getLocal("activeTaskId")).toBeNull();
  });

  it("clearDone removes only done tasks", async () => {
    await setLocal({
      tasks: [task, { ...task, id: "t2", doneAt: T0 }],
    });
    await dispatch({ type: "task/clearDone" });
    expect((await getLocal("tasks")).map((task) => task.id)).toEqual(["t1"]);
  });

  it("stats/clear empties sessions and keeps tasks", async () => {
    await setLocal({
      tasks: [task],
      sessions: [
        {
          id: "s",
          taskId: "t1",
          phase: "work",
          startedAt: 1,
          endedAt: 2,
          completed: true,
        },
      ],
    });
    await dispatch({ type: "stats/clear" });
    expect(await getLocal("sessions")).toEqual([]);
    expect((await getLocal("tasks")).map((task) => task.id)).toEqual(["t1"]);
  });

  it("clearDone and delete keep sessions", async () => {
    const session = {
      id: "s",
      taskId: "t2",
      phase: "work" as const,
      startedAt: 1,
      endedAt: 2,
      completed: true,
    };
    await setLocal({
      tasks: [{ ...task, id: "t2", doneAt: T0 }],
      sessions: [session],
    });
    await dispatch({ type: "task/clearDone" });
    await dispatch({ type: "task/delete", taskId: "t2" });
    expect(await getLocal("sessions")).toEqual([session]);
  });

  it("ticking the last step marks the task done but keeps it active", async () => {
    await run(task);
    await dispatch({ type: "step/toggle", taskId: "t1", stepId: "s1" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBeNull();
    await dispatch({ type: "step/toggle", taskId: "t1", stepId: "s2" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBe(T0 + 5 * MIN);
    expect((await getLocal("timer")).phase).toBe("work");
    await dispatch({ type: "step/toggle", taskId: "t1", stepId: "s2" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBeNull();
  });

  it("task/save sets lastActiveAt", async () => {
    await dispatch({ type: "task/save", task });
    expect((await getLocal("tasks"))[0]?.lastActiveAt).toBe(T0);
  });

  it("check-in stays pending after parking and ticks the right task", async () => {
    await setLocal({ tasks: [task], activeTaskId: "t1" });
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("transient")).checkInTaskId).toBe("t1");
    await dispatch({ type: "task/park" });
    expect((await getLocal("transient")).checkInPending).toBe(true);
    await dispatch({ type: "checkin/answer", stepId: "s1" });
    expect((await getLocal("tasks"))[0]?.steps[0]?.done).toBe(true);
    expect((await getLocal("transient")).checkInPending).toBe(false);
  });

  it("answering the check-in with the last open step marks the task done", async () => {
    const oneLeft = {
      ...task,
      steps: [
        { id: "s1", title: "Outline", done: true },
        { id: "s2", title: "Draft", done: false },
      ],
    };
    await setLocal({ tasks: [oneLeft], activeTaskId: "t1" });
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    await dispatch({ type: "checkin/answer", stepId: "s2" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBe(T0 + 25 * MIN);
  });

  it("an overdue stop keeps the block's check-in pending", async () => {
    await setLocal({ tasks: [task], activeTaskId: "t1" });
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 26 * MIN);
    await dispatch({ type: "timer/stop" });
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(true);
    expect(transient.checkInTaskId).toBe("t1");
  });

  it("resuming the running task keeps its time left", async () => {
    await run(task);
    await dispatch({ type: "task/resume", taskId: "t1" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
  });

  it("resume ignores an endBy in the past", async () => {
    await setLocal({
      tasks: [
        {
          ...task,
          parked: { remainingMs: 18 * MIN, blocksCompleted: 0, parkedAt: T0 },
        },
      ],
    });
    await dispatch({ type: "task/resume", taskId: "t1", endBy: T0 - MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 18 * MIN);
  });

  it("deleting a task clears its pending check-in", async () => {
    await setLocal({ tasks: [task], activeTaskId: "t1" });
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    await dispatch({ type: "task/park" });
    await dispatch({ type: "task/delete", taskId: "t1" });
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(false);
    expect(transient.checkInTaskId).toBeNull();
  });

  it.each([
    ["saved after its block", "task/park"],
    ["still on its overdue block", null],
  ] as const)(
    "marking a task done clears its check-in when %s",
    async (_, before) => {
      await setLocal({ tasks: [task], activeTaskId: "t1" });
      await dispatch({ type: "timer/start" });
      vi.setSystemTime(T0 + 25 * MIN);
      if (before) {
        await fireAlarm("timer-phase");
        await dispatch({ type: before });
      }
      await dispatch({ type: "task/markDone", taskId: "t1" });
      expect(await getLocal("transient")).toMatchObject({
        checkInPending: false,
        checkInTaskId: null,
      });
      expect(fakeBrowser.notifications.getAllCreateOptions()).toEqual({});
    },
  );

  it("answering a check-in never reopens a finished task", async () => {
    await setLocal({ tasks: [{ ...task, doneAt: T0 }], activeTaskId: "t1" });
    await dispatch({ type: "checkin/answer", stepId: "s1" });
    expect((await getLocal("tasks"))[0]?.doneAt).toBe(T0);
  });

  it("clearDone clears a pending check-in pointing to a removed done task", async () => {
    await setLocal({
      tasks: [{ ...task, id: "t1", doneAt: T0 }],
      transient: {
        ...(await getLocal("transient")),
        checkInPending: true,
        checkInTaskId: "t1",
      },
    });
    await dispatch({ type: "task/clearDone" });
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(false);
    expect(transient.checkInTaskId).toBeNull();
  });

  it("clearDone preserves a pending check-in pointing to an open task", async () => {
    await setLocal({
      tasks: [
        { ...task, id: "t1", doneAt: T0 },
        { ...task, id: "t2", doneAt: null },
      ],
      transient: {
        ...(await getLocal("transient")),
        checkInPending: true,
        checkInTaskId: "t2",
      },
    });
    await dispatch({ type: "task/clearDone" });
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(true);
    expect(transient.checkInTaskId).toBe("t2");
  });

  it("task/save keeps an existing lastActiveAt", async () => {
    await dispatch({ type: "task/save", task: { ...task, lastActiveAt: 5 } });
    expect((await getLocal("tasks"))[0]?.lastActiveAt).toBe(5);
  });
});

describe("task/edit", () => {
  const edit = (steps: { id: string; title: string }[], taskId = "t1") =>
    dispatch({ type: "task/edit", taskId, title: "Write report", steps });

  it("changes only the title and steps, and keeps ticks made meanwhile", async () => {
    const saved: Task = {
      ...task,
      lastActiveAt: 5,
      parked: { remainingMs: 12 * MIN, blocksCompleted: 2, parkedAt: T0 },
    };
    await setLocal({ tasks: [saved] });
    await dispatch({ type: "step/toggle", taskId: "t1", stepId: "s2" });
    const result = await edit([
      { id: "s3", title: "Find sources" },
      { id: "s2", title: "First draft" },
    ]);
    expect(result.ok).toBe(true);
    expect(await getLocal("tasks")).toEqual([
      {
        ...saved,
        title: "Write report",
        steps: [
          { id: "s3", title: "Find sources", done: false },
          { id: "s2", title: "First draft", done: true },
        ],
      },
    ]);
  });

  it("refuses a task that is gone or finished", async () => {
    const finished = [{ ...task, doneAt: T0 }];
    await setLocal({ tasks: finished });
    expect((await edit([], "gone")).ok).toBe(false);
    expect((await edit([])).ok).toBe(false);
    expect(await getLocal("tasks")).toEqual(finished);
  });

  it("reopens the running task when a step is added after its last tick", async () => {
    await setLocal({
      tasks: [{ ...task, steps: [], doneAt: T0 }],
      activeTaskId: "t1",
    });
    await edit([]);
    expect((await getLocal("tasks"))[0]?.doneAt).toBe(T0);
    await edit([{ id: "new", title: "Cite" }]);
    expect((await getLocal("tasks"))[0]?.doneAt).toBeNull();
  });

  it("drops the task's check-in when no open step is left to pick", async () => {
    await setLocal({
      tasks: [task],
      transient: {
        ...(await getLocal("transient")),
        checkInPending: true,
        checkInTaskId: "t1",
      },
    });
    await edit([{ id: "s1", title: "Outline" }]);
    expect((await getLocal("transient")).checkInPending).toBe(true);
    await edit([]);
    expect((await getLocal("transient")).checkInPending).toBe(false);
  });
});

describe("task/startRecent", () => {
  const open = (
    id: string,
    lastActiveAt: number,
    remainingMs?: number,
  ): Task => ({
    ...task,
    id,
    title: id,
    lastActiveAt,
    parked:
      remainingMs === undefined
        ? null
        : { remainingMs, blocksCompleted: 1, parkedAt: T0 },
  });

  it("picks up the most recently active open task and its parked time", async () => {
    await setLocal({
      tasks: [
        open("old", T0 - 5 * MIN, 20 * MIN),
        open("recent", T0 - MIN, 7 * MIN),
      ],
    });
    expect((await dispatch({ type: "task/startRecent" })).ok).toBe(true);
    expect(await getLocal("activeTaskId")).toBe("recent");
    const timer = await getLocal("timer");
    expect(timer.phase).toBe("work");
    expect(timer.phaseEndsAt).toBe(T0 + 7 * MIN);
    expect(timer.blocksCompleted).toBe(1);
  });

  it("keeps the active task when one is set", async () => {
    await setLocal({
      tasks: [open("active", T0 - 9 * MIN), open("recent", T0 - MIN)],
      activeTaskId: "active",
    });
    await dispatch({ type: "task/startRecent" });
    expect(await getLocal("activeTaskId")).toBe("active");
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
  });

  it("starts an anonymous block when no task is open", async () => {
    await setLocal({ tasks: [{ ...task, doneAt: T0 }] });
    await dispatch({ type: "task/startRecent" });
    expect(await getLocal("activeTaskId")).toBeNull();
    expect((await getLocal("timer")).phase).toBe("work");
  });

  it("leaves a running block alone", async () => {
    await run(task);
    await dispatch({ type: "task/startRecent" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
  });
});
