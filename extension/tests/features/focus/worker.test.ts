import { stubBrowserApis } from "../../support/platform";
import { T0 } from "../../support/clock";
import { registerStopwatchHandlers } from "@/features/stopwatch/worker";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ signedIn: true }));
vi.mock("@/features/auth/session", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/session")>()),
  isSignedIn: async () => auth.signedIn,
}));
import { dispatch } from "@/worker/controller";
import { registerTaskHandlers } from "@/features/tasks/worker";
import { registerTimerHandlers } from "@/features/timer/worker";
import { NUDGE_VISIBLE_MS } from "@/features/buddy/worker";
import { reconcileFocus, registerFocusHandlers } from "@/features/focus/worker";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";
import { enqueue } from "@/worker/queue";

const MIN = 60_000;

interface InstalledRule {
  id: number;
  condition?: { requestDomains?: string[] };
}
let installed: InstalledRule[] = [];
const updateDynamicRules = vi.fn(
  async (arg: { removeRuleIds: number[]; addRules: InstalledRule[] }) => {
    installed = [
      ...installed.filter((rule) => !arg.removeRuleIds.includes(rule.id)),
      ...arg.addRules,
    ];
  },
);
const getDynamicRules = vi.fn(async () => installed);
const getAll = vi.fn();
const tabsQuery = vi.fn();
const tabsUpdate = vi.fn(async () => undefined);

async function fireAlarm(name: string) {
  const alarm = await fakeBrowser.alarms.get(name);
  await fakeBrowser.alarms.onAlarm.trigger(
    alarm ?? { name, scheduledTime: Date.now(), persistAcrossSessions: false },
  );
}

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  await setLocal({ plan: { plan: "paid", checkedAt: T0, trialEndsAt: null } });
  updateDynamicRules.mockClear();
  installed = [];
  auth.signedIn = true;
  tabsQuery.mockReset().mockResolvedValue([]);
  tabsUpdate.mockClear();
  getAll.mockReset().mockResolvedValue({ origins: ["<all_urls>"] });
  vi.stubGlobal("browser", fakeBrowser);
  stubBrowserApis({
    declarativeNetRequest: { updateDynamicRules, getDynamicRules },
    permissions: { getAll },
  });
  vi.spyOn(fakeBrowser.tabs, "query").mockImplementation(tabsQuery);
  vi.spyOn(fakeBrowser.tabs, "update").mockImplementation(tabsUpdate);
  registerTimerHandlers();
  registerFocusHandlers();
  await updateSettings({ blocklist: ["youtube.com", "reddit.com"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("focus mode", () => {
  it("starts the timer, blocking, rules, nudge alarm and redirects open tabs", async () => {
    tabsQuery.mockResolvedValue([
      { id: 7, url: "https://www.youtube.com/watch?v=1" },
      { id: 8, url: "https://example.com/" },
      { id: 9 },
    ]);
    const response = await dispatch({ type: "focus/set", on: true });
    expect(response.ok).toBe(true);
    expect((await getLocal("timer")).phase).toBe("work");
    expect(await getLocal("blockingOn")).toBe(true);
    expect((await getLocal("focus")).on).toBe(true);
    expect(updateDynamicRules).toHaveBeenCalledWith({
      removeRuleIds: [],
      addRules: expect.arrayContaining([
        expect.objectContaining({ id: 1 }),
        expect.objectContaining({ id: 2 }),
      ]),
    });
    expect(tabsUpdate).toHaveBeenCalledTimes(1);
    expect(tabsUpdate).toHaveBeenCalledWith(7, {
      url: `${fakeBrowser.runtime.getURL("/blocked.html")}#from=tab&https://www.youtube.com/watch?v=1`,
    });
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes).toBe(
      15,
    );
  });

  it("honours endBy on the first phase", async () => {
    await dispatch({ type: "focus/set", on: true, endBy: T0 + 10 * MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 10 * MIN);
  });

  describe("with no active task", () => {
    const mk = (id: string, lastActiveAt: number, remainingMs?: number) => ({
      id,
      title: id,
      createdAt: T0 - 10 * MIN,
      lastActiveAt,
      doneAt: null,
      steps: [{ id: `${id}-s`, title: "Step", done: false }],
      parked:
        remainingMs === undefined
          ? null
          : { remainingMs, blocksCompleted: 2, parkedAt: T0 },
    });

    it("picks up the most recent open task and its parked time", async () => {
      await setLocal({
        tasks: [
          mk("old", T0 - 5 * MIN, 20 * MIN),
          mk("recent", T0 - MIN, 7 * MIN),
          { ...mk("done", T0), doneAt: T0 },
        ],
      });
      await dispatch({ type: "focus/set", on: true });
      expect(await getLocal("activeTaskId")).toBe("recent");
      const timer = await getLocal("timer");
      expect(timer.phase).toBe("work");
      expect(timer.phaseEndsAt).toBe(T0 + 7 * MIN);
      expect(timer.blocksCompleted).toBe(2);
      const tasks = await getLocal("tasks");
      expect(tasks.find((task) => task.id === "recent")?.parked).toBeNull();
      expect(tasks.find((task) => task.id === "old")?.parked).not.toBeNull();
      expect((await getLocal("focus")).on).toBe(true);
    });

    it("shortens the picked-up block to endBy", async () => {
      await setLocal({ tasks: [mk("recent", T0, 20 * MIN)] });
      await dispatch({ type: "focus/set", on: true, endBy: T0 + 5 * MIN });
      expect(await getLocal("activeTaskId")).toBe("recent");
      expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 5 * MIN);
    });

    it("starts an anonymous block when no task is open", async () => {
      await setLocal({ tasks: [{ ...mk("done", T0), doneAt: T0 }] });
      await dispatch({ type: "focus/set", on: true });
      expect(await getLocal("activeTaskId")).toBeNull();
      expect((await getLocal("timer")).phase).toBe("work");
      expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
    });
  });

  it("keeps a running timer and resumes a paused one", async () => {
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "timer/pause" });
    await dispatch({ type: "focus/set", on: true });
    const timer = await getLocal("timer");
    expect(timer.phase).toBe("work");
    expect(timer.pausedAt).toBeNull();
    expect((await getLocal("focus")).on).toBe(true);
  });

  it("nudge names the first unfinished step", async () => {
    await setLocal({
      tasks: [
        {
          id: "t1",
          title: "Essay",
          createdAt: T0,
          doneAt: null,
          steps: [
            { id: "s1", title: "Outline", done: true },
            { id: "s2", title: "Draft intro", done: false },
          ],
        },
      ],
      activeTaskId: "t1",
    });
    await dispatch({ type: "focus/set", on: true });
    vi.setSystemTime(T0 + 15 * MIN);
    await fireAlarm("focus-nudge");
    const transient = await getLocal("transient");
    expect(transient.nudgeText).toBe('Still on "Draft intro"?');
    expect(transient.nudgeUntil).toBe(T0 + 15 * MIN + NUDGE_VISIBLE_MS);
  });

  it("nudge falls back to a generic prompt", async () => {
    await dispatch({ type: "focus/set", on: true });
    await fireAlarm("focus-nudge");
    expect((await getLocal("transient")).nudgeText).toBe("Still on it?");
  });

  it("nudge does nothing while paused", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/pause" });
    await fireAlarm("focus-nudge");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });

  it("focus off removes rules, blocking and the nudge alarm but keeps the timer", async () => {
    await dispatch({ type: "focus/set", on: true });
    updateDynamicRules.mockClear();
    await dispatch({ type: "focus/set", on: false });
    expect(updateDynamicRules).toHaveBeenCalledWith({
      removeRuleIds: [1, 2],
      addRules: [],
    });
    expect(await getLocal("blockingOn")).toBe(false);
    expect((await getLocal("focus")).on).toBe(false);
    expect(await fakeBrowser.alarms.get("focus-nudge")).toBeUndefined();
    expect((await getLocal("timer")).phase).toBe("work");
  });

  it("timer stop ends focus and blocking", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/stop" });
    expect(await getLocal("blockingOn")).toBe(false);
    expect((await getLocal("focus")).on).toBe(false);
    expect(await fakeBrowser.alarms.get("focus-nudge")).toBeUndefined();
    expect(installed).toHaveLength(0);
  });

  it("marking the active task done ends focus and blocking", async () => {
    await setLocal({
      tasks: [
        {
          id: "t1",
          title: "T",
          steps: [],
          createdAt: T0,
          doneAt: null,
        },
      ],
      activeTaskId: "t1",
    });
    registerTaskHandlers();
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "task/markDone", taskId: "t1" });
    expect(await getLocal("blockingOn")).toBe(false);
    expect((await getLocal("focus")).on).toBe(false);
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(installed).toHaveLength(0);
  });

  it("a refused gated command mid-focus leaves focus and blocking on", async () => {
    await dispatch({ type: "focus/set", on: true });
    auth.signedIn = false;
    const response = await dispatch({ type: "timer/start" });
    expect(response.ok).toBe(false);
    expect(await getLocal("needsSignIn")).toBe(true);
    expect(await getLocal("blockingOn")).toBe(true);
    expect((await getLocal("focus")).on).toBe(true);
    expect(installed).toHaveLength(2);
  });

  it("ending focus and blocking works while signed out", async () => {
    await dispatch({ type: "focus/set", on: true });
    auth.signedIn = false;
    expect((await dispatch({ type: "focus/set", on: false })).ok).toBe(true);
    expect(await getLocal("blockingOn")).toBe(false);
    expect(installed).toHaveLength(0);
  });

  it("manual blocking can be turned off while signed out", async () => {
    await dispatch({ type: "blocking/set", on: true });
    expect(installed).toHaveLength(2);
    auth.signedIn = false;
    expect((await dispatch({ type: "blocking/set", on: false })).ok).toBe(true);
    expect(installed).toHaveLength(0);
  });

  it("focus on with a running timer keeps its phaseEndsAt", async () => {
    await dispatch({ type: "timer/start" });
    const before = await getLocal("timer");
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "focus/set", on: true });
    expect((await getLocal("timer")).phaseEndsAt).toBe(before.phaseEndsAt);
    expect(await getLocal("blockingOn")).toBe(true);
  });

  it("blocking stays on through a break", async () => {
    await dispatch({ type: "focus/set", on: true });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("timer")).phase).toBe("shortBreak");
    expect(await getLocal("blockingOn")).toBe(true);
    expect(installed).toHaveLength(2);
  });

  it("keeps the nudge schedule when an unrelated setting changes", async () => {
    await dispatch({ type: "focus/set", on: true });
    const before = (await fakeBrowser.alarms.get("focus-nudge"))?.scheduledTime;
    vi.setSystemTime(T0 + 5 * MIN);
    await updateSettings({ buddyCorner: "top-left" });
    await enqueue(async () => undefined);
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.scheduledTime).toBe(
      before,
    );
  });

  it("reconcile fixes a nudge alarm whose interval is out of date", async () => {
    await dispatch({ type: "focus/set", on: true });
    await fakeBrowser.alarms.create("focus-nudge", { periodInMinutes: 5 });
    await reconcileFocus();
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes).toBe(
      15,
    );
  });

  it("recreates the nudge alarm when the interval changes", async () => {
    await dispatch({ type: "focus/set", on: true });
    await updateSettings({ focusNudgeMinutes: 30 });
    await vi.waitFor(async () =>
      expect(
        (await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes,
      ).toBe(30),
    );
  });
});

describe("manual blocking", () => {
  it("preserves manual rules across focus sessions until explicitly disabled", async () => {
    await dispatch({ type: "blocking/set", on: true });
    await dispatch({ type: "focus/set", on: true });
    await reconcileFocus();
    await dispatch({ type: "focus/set", on: false });
    expect(await getLocal("blockingOn")).toBe(true);
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/stop" });
    expect(await getLocal("blockingOn")).toBe(true);
    expect(installed).toHaveLength(2);
    await dispatch({ type: "blocking/set", on: false });
    expect(installed).toHaveLength(0);
  });

  it("repeated focus starts do not turn temporary rules into manual rules", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "focus/set", on: false });
    expect(await getLocal("blockingOn")).toBe(false);
  });

  it("works without a timer", async () => {
    await dispatch({ type: "blocking/set", on: true });
    expect(await getLocal("blockingOn")).toBe(true);
    expect((await getLocal("timer")).phase).toBe("idle");
    await dispatch({ type: "blocking/set", on: false });
    expect(await getLocal("blockingOn")).toBe(false);
  });

  it("re-applies rules when the blocklist changes while blocking", async () => {
    await dispatch({ type: "blocking/set", on: true });
    updateDynamicRules.mockClear();
    await updateSettings({ blocklist: ["twitter.com"] });
    await vi.waitFor(() => expect(updateDynamicRules).toHaveBeenCalled());
    const [arg] = updateDynamicRules.mock.calls[0] ?? [];
    expect(arg?.addRules[0]?.condition?.requestDomains).toEqual([
      "twitter.com",
    ]);
  });

  it("installs plain block rules for sites without granted access", async () => {
    getAll.mockResolvedValue({ origins: [] });
    await dispatch({ type: "blocking/set", on: true });
    expect(installed).toHaveLength(2);
    expect(
      installed.map((rule) => (rule as { action?: unknown }).action),
    ).toEqual([{ type: "block" }, { type: "block" }]);
  });

  it("does not touch rules on settings change when blocking is off", async () => {
    updateDynamicRules.mockClear();
    await updateSettings({ blocklist: ["twitter.com"] });
    await enqueue(async () => undefined);
    expect(updateDynamicRules).not.toHaveBeenCalled();
  });

  it("stays on when a timer stops while focus mode is off", async () => {
    await dispatch({ type: "blocking/set", on: true });
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/stop" });
    expect(await getLocal("blockingOn")).toBe(true);
    expect(installed).toHaveLength(2);
  });
});

it.each([true, false])(
  "restores manual blocking (%s) after stopwatch focus",
  async (manual) => {
    registerStopwatchHandlers();
    if (manual) await dispatch({ type: "blocking/set", on: true });
    expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(true);
    expect((await dispatch({ type: "focus/set", on: true })).ok).toBe(true);
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(await getLocal("blockingOn")).toBe(true);
    await dispatch({ type: "stopwatch/stop" });
    expect((await getLocal("focus")).on).toBe(false);
    expect(await getLocal("blockingOn")).toBe(manual);
  },
);
