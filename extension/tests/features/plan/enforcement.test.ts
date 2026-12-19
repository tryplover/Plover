import { stubBrowserApis } from "../../support/platform";
import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ signedIn: true }));
vi.mock("@/features/auth/session", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/session")>()),
  isSignedIn: async () => auth.signedIn,
}));

import { registerBlockingHandlers } from "@/features/blocking/worker";
import { registerFocusHandlers } from "@/features/focus/worker";
import type { Plan } from "@/features/plan/limits";
import { storePlan } from "@/features/plan/worker";
import { registerTaskHandlers } from "@/features/tasks/worker";
import { registerTimerHandlers } from "@/features/timer/worker";
import {
  getLocal,
  getSettings,
  setLocal,
  updateSettings,
} from "@/shared/storage";
import type { Task } from "@/shared/types";
import { dispatch } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

const MIN = 60_000;
const SITES = ["a.com", "b.com", "c.com", "d.com", "e.com"];

let installed: { id: number; condition: { requestDomains?: string[] } }[] = [];
const tabsQuery = vi.fn();
const tabsUpdate = vi.fn(async () => undefined);

const blockedDomains = () =>
  installed.flatMap((rule) => rule.condition.requestDomains ?? []);

const setPlan = (plan: Plan) =>
  setLocal({ plan: { plan, checkedAt: T0, trialEndsAt: null } });

async function fireAlarm(name: string) {
  const alarm = await fakeBrowser.alarms.get(name);
  await fakeBrowser.alarms.onAlarm.trigger(
    alarm ?? { name, scheduledTime: Date.now(), persistAcrossSessions: false },
  );
}

function parkedTask(remainingMs: number): Task {
  return {
    id: "t1",
    title: "Write",
    steps: [{ id: "s1", title: "Draft", done: false }],
    createdAt: T0 - MIN,
    doneAt: null,
    parked: { remainingMs, blocksCompleted: 1, parkedAt: T0 - MIN },
  };
}

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  auth.signedIn = true;
  installed = [];
  tabsQuery.mockReset().mockResolvedValue([]);
  tabsUpdate.mockClear();
  stubBrowserApis({
    declarativeNetRequest: {
      getDynamicRules: async () => installed,
      updateDynamicRules: async (arg: {
        removeRuleIds: number[];
        addRules: typeof installed;
      }) => {
        installed = [
          ...installed.filter((rule) => !arg.removeRuleIds.includes(rule.id)),
          ...arg.addRules,
        ];
      },
    },
    permissions: { getAll: async () => ({ origins: ["<all_urls>"] }) },
  });
  vi.spyOn(fakeBrowser.tabs, "query").mockImplementation(tabsQuery);
  vi.spyOn(fakeBrowser.tabs, "update").mockImplementation(tabsUpdate);
  registerTimerHandlers();
  registerTaskHandlers();
  registerFocusHandlers();
  registerBlockingHandlers();
  await updateSettings({ workMinutes: 40, longBreakMinutes: 20 });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("work block cap on free", () => {
  it("timer/start runs 25 minutes with a custom 40-minute setting", async () => {
    await dispatch({ type: "timer/start" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
    expect((await fakeBrowser.alarms.get("timer-phase"))?.scheduledTime).toBe(
      T0 + 25 * MIN,
    );
  });

  it.each([15, 25])("a %i-minute preset runs as set", async (minutes) => {
    await updateSettings({ workMinutes: minutes });
    await dispatch({ type: "timer/start" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + minutes * MIN);
  });

  it("paid runs the full setting", async () => {
    await setPlan("paid");
    await dispatch({ type: "timer/start" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 40 * MIN);
  });

  it("an endBy further out is capped, a nearer one is kept", async () => {
    await dispatch({ type: "timer/start", endBy: T0 + 50 * MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
    await dispatch({ type: "timer/stop" });
    await dispatch({ type: "timer/start", endBy: T0 + 10 * MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 10 * MIN);
  });

  it("focus/set with endBy is capped too", async () => {
    await dispatch({ type: "focus/set", on: true, endBy: T0 + 50 * MIN });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 25 * MIN);
  });

  it("a block that starts after a break is capped", async () => {
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/skip" });
    expect((await getLocal("timer")).phase).toBe("shortBreak");
    await dispatch({ type: "timer/skip" });
    const timer = await getLocal("timer");
    expect(timer.phase).toBe("work");
    expect(timer.phaseEndsAt).toBe(T0 + 25 * MIN);
  });

  it("a block that waits after a break is 25 minutes when started", async () => {
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    vi.setSystemTime(T0 + 30 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("transient")).awaitingStart).toBe(true);
    vi.setSystemTime(T0 + 40 * MIN);
    await dispatch({ type: "timer/resume" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 65 * MIN);
  });

  it("breaks keep their own length", async () => {
    await setLocal({
      timer: {
        phase: "work",
        phaseEndsAt: T0,
        blocksCompleted: 3,
        pausedAt: null,
      },
    });
    await fireAlarm("timer-phase");
    const timer = await getLocal("timer");
    expect(timer.phase).toBe("longBreak");
    expect(timer.phaseEndsAt).toBe(T0 + 20 * MIN);
  });

  it("resuming a parked task with more time left than allowed is capped", async () => {
    await setLocal({ tasks: [parkedTask(32 * MIN)] });
    await dispatch({ type: "task/resume", taskId: "t1" });
    const timer = await getLocal("timer");
    expect(timer.phaseEndsAt).toBe(T0 + 25 * MIN);
    expect(timer.blocksCompleted).toBe(1);
  });

  it("resuming a parked task with less time left keeps it", async () => {
    await setLocal({ tasks: [parkedTask(6 * MIN)] });
    await dispatch({ type: "task/resume", taskId: "t1" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 6 * MIN);
  });

  it("a task parked during a break saves a 25-minute block", async () => {
    await setLocal({ tasks: [parkedTask(5 * MIN)] });
    await dispatch({ type: "task/resume", taskId: "t1" });
    await dispatch({ type: "timer/skip" });
    await dispatch({ type: "timer/stop" });
    const [task] = await getLocal("tasks");
    expect(task?.parked?.remainingMs).toBe(25 * MIN);
  });

  it("a paused block resumed after a downgrade is capped", async () => {
    await setPlan("paid");
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/pause" });
    await setPlan("free");
    vi.setSystemTime(T0 + MIN);
    await dispatch({ type: "timer/resume" });
    expect((await getLocal("timer")).phaseEndsAt).toBe(T0 + 26 * MIN);
  });

  it("the setting itself is kept", async () => {
    await dispatch({ type: "timer/start" });
    expect((await getSettings()).workMinutes).toBe(40);
  });
});

describe("blocked sites cap on free", () => {
  beforeEach(async () => {
    await updateSettings({ blocklist: SITES });
  });

  it("installs rules for the first 3 sites only", async () => {
    await dispatch({ type: "blocking/set", on: true });
    expect(blockedDomains()).toEqual(["a.com", "b.com", "c.com"]);
  });

  it("paid installs rules for every site", async () => {
    await setPlan("paid");
    await dispatch({ type: "blocking/set", on: true });
    expect(blockedDomains()).toEqual(SITES);
  });

  it("redirects open tabs only on enforced sites", async () => {
    tabsQuery.mockResolvedValue([
      { id: 1, url: "https://a.com/" },
      { id: 2, url: "https://e.com/" },
    ]);
    await dispatch({ type: "blocking/set", on: true });
    expect(tabsUpdate).toHaveBeenCalledTimes(1);
    expect(tabsUpdate).toHaveBeenCalledWith(1, expect.anything());
  });

  it("focus mode enforces the same 3", async () => {
    await dispatch({ type: "focus/set", on: true });
    expect(blockedDomains()).toEqual(["a.com", "b.com", "c.com"]);
  });

  it("a settings change re-applies with the cap", async () => {
    await dispatch({ type: "blocking/set", on: true });
    await updateSettings({ blocklist: ["x.com", ...SITES] });
    await vi.waitFor(() =>
      expect(blockedDomains()).toEqual(["x.com", "a.com", "b.com"]),
    );
  });

  it("a locked site cannot be peeked (it is not blocked)", async () => {
    await dispatch({ type: "blocking/set", on: true });
    const response = await dispatch({
      type: "blocking/peek",
      domain: "e.com",
      minutes: 5,
    });
    expect(response.ok).toBe(false);
    expect(
      (await dispatch({ type: "blocking/peek", domain: "a.com", minutes: 5 }))
        .ok,
    ).toBe(true);
    expect(blockedDomains()).toEqual(["b.com", "c.com"]);
  });

  it("upgrading while blocking is on enforces every site at once", async () => {
    await dispatch({ type: "blocking/set", on: true });
    await enqueue(() =>
      storePlan({ plan: "paid", checkedAt: T0, trialEndsAt: null }),
    );
    expect(blockedDomains()).toEqual(SITES);
    await enqueue(() =>
      storePlan({ plan: "free", checkedAt: T0, trialEndsAt: null }),
    );
    expect(blockedDomains()).toEqual(["a.com", "b.com", "c.com"]);
  });

  it("a plan change while blocking is off installs nothing", async () => {
    await enqueue(() =>
      storePlan({ plan: "paid", checkedAt: T0, trialEndsAt: null }),
    );
    expect(installed).toEqual([]);
  });

  it("keeps the whole list in settings", async () => {
    await dispatch({ type: "blocking/set", on: true });
    expect((await getSettings()).blocklist).toEqual(SITES);
  });
});
