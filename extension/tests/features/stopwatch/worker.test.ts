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
