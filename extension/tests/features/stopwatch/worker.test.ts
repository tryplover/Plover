import { groupCycles } from "@/features/stats/cycles";
import { toCsv } from "@/features/stats/export-csv";
import { summarize, dailyFocus } from "@/features/stats/stats";
import { taskStats } from "@/features/tasks/history";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dispatch } from "@/worker/controller";
import { getLocal, setLocal } from "@/shared/storage";
import { registerStopwatchHandlers } from "@/features/stopwatch/worker";
import { formatStopwatch } from "@/features/stopwatch/time";

const now = 1_750_000_000_000;
beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  await fakeBrowser.storage.local.set({ "sb-test-auth-token": "{}" });
  await setLocal({ needsSignIn: false });
  registerStopwatchHandlers();
});
afterEach(() => {
  vi.useRealTimers();
});

it("keeps elapsed time across restarts and excludes pauses", async () => {
  await dispatch({ type: "stopwatch/start" });
  vi.setSystemTime(now + 90061000);
  registerStopwatchHandlers();
  await dispatch({ type: "stopwatch/start" });
  await dispatch({ type: "stopwatch/pause" });
  vi.setSystemTime(now + 90161000);
  await dispatch({ type: "stopwatch/pause" });
  expect(formatStopwatch(await getLocal("stopwatch"), Date.now())).toBe(
    "25:01:01",
  );
  await dispatch({ type: "stopwatch/resume" });
  vi.setSystemTime(now + 90162000);
  expect(formatStopwatch(await getLocal("stopwatch"), Date.now())).toBe(
    "25:01:02",
  );
  await setLocal({ needsSignIn: true });
  expect((await dispatch({ type: "stopwatch/stop" })).ok).toBe(true);
  expect(await getLocal("stopwatch")).toBeNull();
  expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(false);
});
it("prevents simultaneous timers in either order", async () => {
  const timer = await getLocal("timer");
  await setLocal({ timer: { ...timer, phase: "work" } });
  expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(false);
  await setLocal({ timer });
  await dispatch({ type: "stopwatch/start" });
  for (const type of ["timer/start", "task/startRecent"] as const)
    expect(await dispatch({ type })).toEqual({
      ok: false,
      error: "Stop the stopwatch first.",
    });
});

it("logs one task session without changing the active task or counting a Pomodoro", async () => {
  const task = {
    id: "draft",
    title: "Design",
    createdAt: now,
    steps: [],
    doneAt: null,
  };
  await setLocal({ tasks: [task] });
  expect(
    (await dispatch({ type: "stopwatch/start", taskId: "missing" })).ok,
  ).toBe(false);
  await dispatch({ type: "stopwatch/start", taskId: task.id });
  vi.setSystemTime(now + 120000);
  await dispatch({ type: "stopwatch/pause" });
  vi.setSystemTime(now + 180000);
  await dispatch({ type: "stopwatch/resume" });
  vi.setSystemTime(now + 240000);
  await dispatch({ type: "stopwatch/pause" });
  vi.setSystemTime(now + 360000);
  await Promise.all([
    dispatch({ type: "stopwatch/stop" }),
    dispatch({ type: "stopwatch/stop" }),
  ]);
  const sessions = await getLocal("sessions");
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({
    mode: "stopwatch",
    taskId: "draft",
    taskTitle: "Design",
  });
  expect(await getLocal("activeTaskId")).toBeNull();
  expect(taskStats(task, sessions)).toEqual({ focusMs: 180000, blocks: 0 });
  expect(summarize(sessions, [task], now, Date.now())).toMatchObject({
    focusMs: 180000,
    pomodoros: 0,
    cycles: 0,
  });
  expect(dailyFocus(sessions, now, 1)[0]).toMatchObject({
    focusMs: 180000,
    pomodoros: 0,
  });
  expect(groupCycles(sessions)[0]?.pomodoros).toBe(0);
  expect(toCsv(sessions)).toContain(",stopwatch,Design,");
});

it("supports unassigned work and ignores accidental subsecond starts", async () => {
  await dispatch({ type: "stopwatch/start" });
  await dispatch({ type: "stopwatch/stop" });
  expect(await getLocal("sessions")).toEqual([]);
  await dispatch({ type: "stopwatch/start" });
  vi.setSystemTime(now + 2000);
  await dispatch({ type: "stopwatch/stop" });
  expect((await getLocal("sessions"))[0]).toMatchObject({
    taskId: null,
    taskTitle: null,
  });
});
