import { makeFocus } from "../support/factories";
import { stubBrowserApis } from "../support/platform";
import { T0 } from "../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerCalendarHandlers } from "@/features/calendar/worker";
import { registerFocusHandlers } from "@/features/focus/worker";
import { reconcile } from "@/worker/reconcile";
import { registerTimerHandlers } from "@/features/timer/worker";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";

const MIN = 60_000;
const fetchMock = vi.fn();
const scripting = {
  getRegisteredContentScripts: vi.fn(),
  registerContentScripts: vi.fn(),
  updateContentScripts: vi.fn(),
  unregisterContentScripts: vi.fn(),
};
const getAllPermissions = vi.fn();
let failRuleInstall = false;
let installed: { id: number; condition: { requestDomains?: string[] } }[] = [];

beforeEach(async () => {
  fakeBrowser.reset();
  for (const fn of [...Object.values(scripting), getAllPermissions])
    fn.mockReset();
  scripting.getRegisteredContentScripts.mockResolvedValue([]);
  getAllPermissions.mockResolvedValue({ origins: [] });
  installed = [];
  failRuleInstall = false;
  stubBrowserApis({
    scripting,
    permissions: { getAll: getAllPermissions },
    declarativeNetRequest: {
      getDynamicRules: async () => installed,
      updateDynamicRules: async (arg: { addRules: typeof installed }) => {
        if (failRuleInstall) throw new Error("dnr down");
        installed = arg.addRules;
      },
    },
  });
  Object.assign(fakeBrowser.runtime, {
    getManifest: () => ({ version: "1.2.3" }),
    setUninstallURL: () => Promise.resolve(),
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    Response.json({
      items: [
        {
          id: "a",
          summary: "Stand-up",
          start: { dateTime: new Date(T0 + 20 * MIN).toISOString() },
          end: { dateTime: new Date(T0 + 50 * MIN).toISOString() },
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  registerTimerHandlers();
  registerFocusHandlers();
  registerCalendarHandlers();
  await setLocal({
    timer: {
      phase: "work",
      phaseEndsAt: T0 + 20 * MIN,
      blocksCompleted: 0,
      pausedAt: null,
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("reconcile", () => {
  it("removes stray blocking rules when focus is off", async () => {
    installed = [{ id: 1, condition: { requestDomains: ["youtube.com"] } }];
    await reconcile();
    expect(installed).toEqual([]);
  });

  it("installs blocking rules when focus is on", async () => {
    await updateSettings({ blocklist: ["youtube.com"] });
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await reconcile();
    expect(installed.map((rule) => rule.condition.requestDomains)).toEqual([
      ["youtube.com"],
    ]);
  });

  it("recreates focus-nudge, calendar-refresh and calendar-headsup", async () => {
    await setLocal({
      focus: makeFocus({ on: true, startedAt: T0 - 5 * MIN }),
      calendarConnected: true,
    });
    await fakeBrowser.storage.session.set({
      googleToken: { accessToken: "tok", expiresAt: T0 + 60 * MIN },
    });
    await fakeBrowser.alarms.clearAll();

    await reconcile();

    expect((await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes).toBe(
      15,
    );
    expect(
      (await fakeBrowser.alarms.get("calendar-refresh"))?.periodInMinutes,
    ).toBe(15);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);
    expect((await fakeBrowser.alarms.get("timer-phase"))?.scheduledTime).toBe(
      T0 + 20 * MIN,
    );
  });

  it("moves old manual blocking into focus mode and arms its nudge", async () => {
    await fakeBrowser.storage.local.set({ blockingOn: true });
    await reconcile();
    expect(await getLocal("focus")).toEqual(
      makeFocus({ on: true, startedAt: T0 }),
    );
    expect(await fakeBrowser.storage.local.get("blockingOn")).toEqual({});
    expect((await fakeBrowser.alarms.get("focus-nudge"))?.periodInMinutes).toBe(
      15,
    );
  });

  it("recreates nothing extra when focus is off and calendar is disconnected", async () => {
    await fakeBrowser.alarms.clearAll();
    await reconcile();
    const names = (await fakeBrowser.alarms.getAll()).map(
      (alarm) => alarm.name,
    );
    expect(names).not.toContain("focus-nudge");
    expect(names).not.toContain("calendar-refresh");
    expect(names).not.toContain("calendar-headsup");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("registers the buddy script when all sites are granted", async () => {
    getAllPermissions.mockResolvedValue({ origins: ["<all_urls>"] });
    await reconcile();
    expect(scripting.registerContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({ id: "plover-buddy", matches: ["<all_urls>"] }),
    ]);
  });

  it("drops expired peeks, re-blocks their sites and re-arms peek-end", async () => {
    await updateSettings({ blocklist: ["youtube.com", "reddit.com"] });
    await setLocal({
      focus: makeFocus({ on: true, startedAt: T0 }),
      peeks: { "youtube.com": T0 - MIN, "reddit.com": T0 + 4 * MIN },
    });
    await reconcile();
    expect(await getLocal("peeks")).toEqual({ "reddit.com": T0 + 4 * MIN });
    expect(installed.flatMap((rule) => rule.condition.requestDomains)).toEqual([
      "youtube.com",
    ]);
    expect((await fakeBrowser.alarms.get("peek-end"))?.scheduledTime).toBe(
      T0 + 4 * MIN,
    );
  });

  it("runs the remaining steps and logs the step name when one throws", async () => {
    const logged = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    getAllPermissions.mockResolvedValue({ origins: ["<all_urls>"] });
    await updateSettings({ blocklist: ["youtube.com"] });
    await setLocal({
      focus: makeFocus({ on: true, startedAt: T0 }),
      peeks: { "youtube.com": T0 - MIN },
    });
    failRuleInstall = true;
    await setLocal({ calendarConnected: true });
    await fakeBrowser.storage.session.set({
      googleToken: { accessToken: "tok", expiresAt: T0 + 60 * MIN },
    });

    await expect(reconcile()).resolves.toBeUndefined();

    expect(scripting.registerContentScripts).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining("settlePeeks"),
      expect.any(Error),
    );
  });
});
