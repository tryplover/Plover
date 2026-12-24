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
import { IDLE_TIMER } from "@/features/timer/machine";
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

async function blockingOn(): Promise<boolean> {
  return (await getLocal("focus")).on && installed.length > 0;
}

describe("focus mode", () => {
  it("removes stray rules when turned off while already off", async () => {
    installed = [{ id: 1, condition: { requestDomains: ["youtube.com"] } }];
    expect((await getLocal("focus")).on).toBe(false);
    await dispatch({ type: "focus/set", on: false });
    expect(installed).toEqual([]);
  });

  it("turns on blocking, rules, the nudge alarm and redirects open tabs", async () => {
    tabsQuery.mockResolvedValue([
      { id: 7, url: "https://www.youtube.com/watch?v=1" },
      { id: 8, url: "https://example.com/" },
      { id: 9 },
    ]);
    const response = await dispatch({ type: "focus/set", on: true });
    expect(response.ok).toBe(true);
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

  it("leaves an idle timer idle and starts no block or stopwatch", async () => {
    await setLocal({
      tasks: [
        {
          id: "t1",
          title: "Essay",
          createdAt: T0,
          doneAt: null,
          steps: [],
          lastActiveAt: T0,
        },
      ],
    });
    await dispatch({ type: "focus/set", on: true });
    expect(await getLocal("timer")).toEqual(IDLE_TIMER);
    expect(await getLocal("activeTaskId")).toBeNull();
    expect(await getLocal("stopwatch")).toBeNull();
    expect(await blockingOn()).toBe(true);
  });

  it("leaves a paused timer paused", async () => {
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "timer/pause" });
    await dispatch({ type: "focus/set", on: true });
    expect((await getLocal("timer")).pausedAt).toBe(T0 + MIN);
  });

  it("keeps a running timer's end time", async () => {
    await dispatch({ type: "timer/start" });
    const before = await getLocal("timer");
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "focus/set", on: true });
    expect(await getLocal("timer")).toEqual(before);
  });

  it("focus off removes rules and the nudge alarm but keeps the timer", async () => {
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    updateDynamicRules.mockClear();
    await dispatch({ type: "focus/set", on: false });
    expect(updateDynamicRules).toHaveBeenCalledWith({
      removeRuleIds: [1, 2],
      addRules: [],
    });
    expect((await getLocal("focus")).on).toBe(false);
    expect(await fakeBrowser.alarms.get("focus-nudge")).toBeUndefined();
    expect((await getLocal("timer")).phase).toBe("work");
  });

  it("turning focus on twice, then off, leaves blocking off", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "focus/set", on: false });
    expect((await getLocal("focus")).on).toBe(false);
    expect(installed).toHaveLength(0);
  });

  it("stays on when the timer stops", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/stop" });
    expect(await blockingOn()).toBe(true);
    expect(await fakeBrowser.alarms.get("focus-nudge")).toBeDefined();
  });

  it("stays on when the active task is marked done", async () => {
    await setLocal({
      tasks: [{ id: "t1", title: "T", steps: [], createdAt: T0, doneAt: null }],
      activeTaskId: "t1",
    });
    registerTaskHandlers();
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "task/markDone", taskId: "t1" });
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(await blockingOn()).toBe(true);
  });

  it("stays on when the stopwatch stops", async () => {
    registerStopwatchHandlers();
    expect((await dispatch({ type: "stopwatch/start" })).ok).toBe(true);
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "stopwatch/stop" });
    expect(await getLocal("stopwatch")).toBeNull();
    expect(await blockingOn()).toBe(true);
  });

  it("stays on through a break", async () => {
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("timer")).phase).toBe("shortBreak");
    expect(await blockingOn()).toBe(true);
  });

  it("a refused gated command mid-focus leaves focus and blocking on", async () => {
    await dispatch({ type: "focus/set", on: true });
    auth.signedIn = false;
    const response = await dispatch({ type: "timer/start" });
    expect(response.ok).toBe(false);
    expect(await getLocal("needsSignIn")).toBe(true);
    expect(await blockingOn()).toBe(true);
    expect(installed).toHaveLength(2);
  });

  it("ending focus works while signed out", async () => {
    await dispatch({ type: "focus/set", on: true });
    auth.signedIn = false;
    expect((await dispatch({ type: "focus/set", on: false })).ok).toBe(true);
    expect(installed).toHaveLength(0);
  });

  it("installs plain block rules for sites without granted access", async () => {
    getAll.mockResolvedValue({ origins: [] });
    await dispatch({ type: "focus/set", on: true });
    expect(installed).toHaveLength(2);
    expect(
      installed.map((rule) => (rule as { action?: unknown }).action),
    ).toEqual([{ type: "block" }, { type: "block" }]);
  });

  it("re-applies rules when the blocklist changes while focus is on", async () => {
    await dispatch({ type: "focus/set", on: true });
    updateDynamicRules.mockClear();
    await updateSettings({ blocklist: ["twitter.com"] });
    await vi.waitFor(() => expect(updateDynamicRules).toHaveBeenCalled());
    const [arg] = updateDynamicRules.mock.calls[0] ?? [];
    expect(
      arg?.addRules.flatMap((rule) => rule.condition?.requestDomains),
    ).toEqual(["youtube.com", "reddit.com", "twitter.com"]);
  });

  it("does not touch rules on settings change when focus is off", async () => {
    updateDynamicRules.mockClear();
    await updateSettings({ blocklist: ["twitter.com"] });
    await enqueue(async () => undefined);
    expect(updateDynamicRules).not.toHaveBeenCalled();
  });
});

describe("focus nudge", () => {
  it("names the first unfinished step", async () => {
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
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    vi.setSystemTime(T0 + 15 * MIN);
    await fireAlarm("focus-nudge");
    const transient = await getLocal("transient");
    expect(transient.nudgeText).toBe('Still on "Draft intro"?');
    expect(transient.nudgeUntil).toBe(T0 + 15 * MIN + NUDGE_VISIBLE_MS);
  });

  it("falls back to a generic prompt with no task", async () => {
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    await fireAlarm("focus-nudge");
    expect((await getLocal("transient")).nudgeText).toBe("Still on it?");
  });

  it("stays quiet with focus on and nothing timing", async () => {
    await dispatch({ type: "focus/set", on: true });
    await fireAlarm("focus-nudge");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });

  it("does nothing while the timer is paused", async () => {
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "timer/pause" });
    await fireAlarm("focus-nudge");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });

  it("keeps its schedule when an unrelated setting changes", async () => {
    await dispatch({ type: "focus/set", on: true });
    const before = (await fakeBrowser.alarms.get("focus-nudge"))?.scheduledTime;
    vi.setSystemTime(T0 + 5 * MIN);
    await updateSettings({ buddyCorner: "top-left" });
    await enqueue(async () => undefined);
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.scheduledTime).toBe(
      before,
    );
  });

  it("reconcile fixes an alarm whose interval is out of date", async () => {
    await dispatch({ type: "focus/set", on: true });
    await fakeBrowser.alarms.create("focus-nudge", { periodInMinutes: 5 });
    await reconcileFocus();
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes).toBe(
      15,
    );
  });

  it("is recreated when the interval changes", async () => {
    await dispatch({ type: "focus/set", on: true });
    await updateSettings({ focusNudgeMinutes: 30 });
    await vi.waitFor(async () =>
      expect(
        (await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes,
      ).toBe(30),
    );
  });
});
