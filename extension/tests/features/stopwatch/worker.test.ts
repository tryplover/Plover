import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatch } from "@/worker/controller";
import { getLocal, loadLocalState, setLocal } from "@/shared/storage";
import { registerStopwatchHandlers } from "@/features/stopwatch/worker";
import { formatStopwatch } from "@/features/stopwatch/time";

const now = 1_750_000_000_000;
const paid = { plan: "paid", checkedAt: now } as const;

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  await fakeBrowser.storage.local.set({ "sb-test-auth-token": "{}" });
  await setLocal({ plan: paid, needsSignIn: false });
  registerStopwatchHandlers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Pro stopwatch", () => {
  it("requires an authenticated Pro plan even for direct commands", async () => {
    await setLocal({ plan: { plan: "free", checkedAt: now } });
    expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(false);
    await setLocal({ plan: paid, needsSignIn: true });
    expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(false);
    expect(await getLocal("stopwatch")).toBeNull();
  });

  it("counts beyond a day across worker restarts, while leaving the countdown untouched", async () => {
    const before = await getLocal("timer");
    expect(await dispatch({ type: "stopwatch/start" })).toEqual({ ok: true });
    vi.setSystemTime(now + 90_123_500);
    registerStopwatchHandlers();
    await dispatch({ type: "stopwatch/start" });
    const { stopwatch } = await loadLocalState();
    expect(formatStopwatch(stopwatch, Date.now())).toBe("25:02:03");
    expect(await getLocal("timer")).toEqual(before);
    expect(await fakeBrowser.alarms.getAll()).toEqual([]);
  });

  it("lets a downgraded, signed-out user stop, preserves the result and resets on a new Pro start", async () => {
    await dispatch({ type: "stopwatch/start" });
    await setLocal({
      plan: { plan: "free", checkedAt: now },
      needsSignIn: true,
    });
    vi.setSystemTime(now + 61_000);
    expect((await dispatch({ type: "stopwatch/stop" })).ok).toBe(true);
    vi.setSystemTime(now + 81_000);
    await dispatch({ type: "stopwatch/stop" });
    expect(formatStopwatch(await getLocal("stopwatch"), Date.now())).toBe(
      "00:01:01",
    );
    await setLocal({ plan: paid, needsSignIn: false });
    await dispatch({ type: "stopwatch/start" });
    expect(formatStopwatch(await getLocal("stopwatch"), Date.now())).toBe(
      "00:00:00",
    );
  });

  it("never shows negative time before the first tick or on a backwards clock jump", () => {
    expect(formatStopwatch(null, now)).toBe("00:00:00");
    expect(formatStopwatch({ startedAt: now, stoppedAt: null }, now - 1)).toBe(
      "00:00:00",
    );
  });
});
