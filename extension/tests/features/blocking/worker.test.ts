import { makeFocus } from "../../support/factories";
import { stubBrowserApis } from "../../support/platform";
import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isHostBlocked,
  peek,
  PEEK_ALARM,
  reapplyBlocking,
  registerBlockingHandlers,
  setBlocking,
} from "@/features/blocking/worker";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";

const MIN = 60_000;

let installed: { id: number; condition: { requestDomains?: string[] } }[] = [];
const updateDynamicRules = vi.fn(
  async (arg: { removeRuleIds: number[]; addRules: typeof installed }) => {
    installed = [
      ...installed.filter((rule) => !arg.removeRuleIds.includes(rule.id)),
      ...arg.addRules,
    ];
  },
);
const tabsQuery = vi.fn();
const tabsUpdate = vi.fn(async () => undefined);

const blockedDomains = () =>
  installed.flatMap((rule) => rule.condition.requestDomains ?? []);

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
  installed = [];
  updateDynamicRules.mockClear();
  tabsQuery.mockReset().mockResolvedValue([]);
  tabsUpdate.mockClear();
  vi.stubGlobal("browser", fakeBrowser);
  stubBrowserApis({
    declarativeNetRequest: {
      updateDynamicRules,
      getDynamicRules: async () => installed,
    },
    permissions: { getAll: async () => ({ origins: ["<all_urls>"] }) },
  });
  vi.spyOn(fakeBrowser.tabs, "query").mockImplementation(tabsQuery);
  vi.spyOn(fakeBrowser.tabs, "update").mockImplementation(tabsUpdate);
  registerBlockingHandlers();
  await updateSettings({ blocklist: ["example.com", "reddit.com"] });
  await turnBlocking(true);
});

async function turnBlocking(on: boolean) {
  await setLocal({ focus: makeFocus({ on, startedAt: on ? T0 : null }) });
  await setBlocking(on);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("peek", () => {
  it("unblocks the site's blocklist entry and arms the peek-end alarm", async () => {
    expect(await peek("news.example.com", 5)).toBe(true);
    expect(await getLocal("peeks")).toEqual({ "example.com": T0 + 5 * MIN });
    expect(blockedDomains()).toEqual(["reddit.com"]);
    expect((await fakeBrowser.alarms.get(PEEK_ALARM))?.scheduledTime).toBe(
      T0 + 5 * MIN,
    );
  });

  it("ignores a site that is not on the blocklist", async () => {
    expect(await isHostBlocked("youtube.com")).toBe(false);
    expect(await peek("youtube.com", 5)).toBe(false);
    expect(await getLocal("peeks")).toEqual({});
    expect(await fakeBrowser.alarms.get(PEEK_ALARM)).toBeUndefined();
  });

  it("ignores a peek while blocking is off", async () => {
    await turnBlocking(false);
    expect(await peek("example.com", 5)).toBe(false);
    expect(await getLocal("peeks")).toEqual({});
  });

  it("re-blocks the site and redirects its open tabs when the alarm fires", async () => {
    await peek("example.com", 5);
    await peek("reddit.com", 10);
    expect(blockedDomains()).toEqual([]);
    tabsQuery.mockResolvedValue([
      { id: 3, url: "https://news.example.com/a" },
      { id: 4, url: "https://reddit.com/r/x" },
    ]);
    vi.setSystemTime(T0 + 5 * MIN);
    await fireAlarm(PEEK_ALARM);
    expect(await getLocal("peeks")).toEqual({ "reddit.com": T0 + 10 * MIN });
    expect(blockedDomains()).toEqual(["example.com"]);
    expect(tabsUpdate).toHaveBeenCalledTimes(1);
    expect(tabsUpdate).toHaveBeenCalledWith(3, {
      url: "chrome-extension://test-extension-id/blocked.html#from=tab&https://news.example.com/a",
    });
    expect((await fakeBrowser.alarms.get(PEEK_ALARM))?.scheduledTime).toBe(
      T0 + 10 * MIN,
    );
  });

  it("keeps peeked sites open when blocking is applied again", async () => {
    await peek("example.com", 5);
    tabsQuery.mockResolvedValue([{ id: 3, url: "https://example.com/" }]);
    await setBlocking(true);
    expect(blockedDomains()).toEqual(["reddit.com"]);
    expect(tabsUpdate).not.toHaveBeenCalled();
  });

  it("turning blocking off clears peeks and the alarm", async () => {
    await peek("example.com", 5);
    await setBlocking(false);
    expect(await getLocal("peeks")).toEqual({});
    expect(await fakeBrowser.alarms.get(PEEK_ALARM)).toBeUndefined();
    expect(installed).toEqual([]);
  });

  it("drops a stale peek left over from before a restart", async () => {
    await setLocal({ peeks: { "example.com": T0 - 1 } });
    await peek("reddit.com", 3);
    expect(await getLocal("peeks")).toEqual({ "reddit.com": T0 + 3 * MIN });
    expect(blockedDomains()).toEqual(["example.com"]);
  });
});

describe("setBlocking", () => {
  it("reports unexpected tab failures without logging browsing data", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    tabsQuery.mockResolvedValue([
      { id: 1, url: "https://example.com/private" },
    ]);
    tabsUpdate.mockRejectedValueOnce(
      new Error("Cannot open https://example.com/private"),
    );
    await setBlocking(true);
    expect(warn).toHaveBeenCalledWith("Plover could not redirect an open tab.");
    warn.mockRestore();
  });

  it("continues redirecting remaining tabs when a tab closes mid-redirect", async () => {
    tabsQuery.mockResolvedValue([
      { id: 1, url: "https://example.com/a" },
      { id: 2, url: "https://reddit.com/r/x" },
    ]);
    tabsUpdate
      .mockRejectedValueOnce(new Error("No tab with id: 1"))
      .mockResolvedValueOnce(undefined);

    await expect(setBlocking(true)).resolves.toEqual([
      "example.com",
      "reddit.com",
    ]);

    expect(tabsUpdate).toHaveBeenCalledTimes(2);
    expect(tabsUpdate).toHaveBeenNthCalledWith(2, 2, {
      url: "chrome-extension://test-extension-id/blocked.html#from=tab&https://reddit.com/r/x",
    });
  });
});

describe("held sites", () => {
  it("keeps blocking a site removed from the list while focus is on", async () => {
    await reapplyBlocking();
    await updateSettings({ blocklist: ["reddit.com"] });
    await reapplyBlocking();
    expect(blockedDomains()).toEqual(["example.com", "reddit.com"]);
    expect(await peek("example.com", 5)).toBe(true);
  });

  it("records the sites of an older install's session that had none", async () => {
    await reapplyBlocking();
    expect((await getLocal("focus")).heldSites).toEqual([
      "example.com",
      "reddit.com",
    ]);
  });
});
