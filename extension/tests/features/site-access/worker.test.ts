import { makeFocus } from "../../support/factories";
import { stubBrowserApis, stubTabsQuery } from "../../support/platform";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  openWelcome,
  refreshBuddyInOpenTabs,
  registerSiteAccess,
  syncBuddyScript,
} from "@/features/site-access/worker";
import { DISMISS_MS } from "@/features/site-access/origins";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";
import { dispatch } from "@/worker/controller";
import { enqueue } from "@/worker/queue";

type PermsListener = (p: { origins?: string[] }) => void;

const scripting = {
  getRegisteredContentScripts: vi.fn(),
  registerContentScripts: vi.fn(),
  updateContentScripts: vi.fn(),
  unregisterContentScripts: vi.fn(),
  executeScript: vi.fn(),
};
const permissions = {
  getAll: vi.fn(),
  onAdded: { addListener: vi.fn() },
  onRemoved: { addListener: vi.fn() },
};
const tabsQuery = vi.fn();
const setUninstallURL = vi.fn();
const updateDynamicRules = vi.fn();
const getDynamicRules = vi.fn();

beforeEach(() => {
  fakeBrowser.reset();
  for (const fn of [
    ...Object.values(scripting),
    permissions.getAll,
    permissions.onAdded.addListener,
    permissions.onRemoved.addListener,
    tabsQuery,
    setUninstallURL,
    updateDynamicRules,
    getDynamicRules,
  ])
    fn.mockReset();
  setUninstallURL.mockResolvedValue(undefined);
  Object.assign(fakeBrowser.runtime, {
    getManifest: () => ({ version: "1.2.3" }),
    setUninstallURL,
  });
  scripting.getRegisteredContentScripts.mockResolvedValue([]);
  scripting.executeScript.mockResolvedValue([]);
  permissions.getAll.mockResolvedValue({ origins: [] });
  tabsQuery.mockResolvedValue([]);
  getDynamicRules.mockResolvedValue([]);
  updateDynamicRules.mockResolvedValue(undefined);
  stubBrowserApis({
    scripting,
    permissions,
    declarativeNetRequest: { updateDynamicRules, getDynamicRules },
  });
  stubTabsQuery(tabsQuery);
});

describe("syncBuddyScript", () => {
  it("does nothing when nothing is granted or registered", async () => {
    await syncBuddyScript();
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
    expect(scripting.unregisterContentScripts).not.toHaveBeenCalled();
  });

  it("unregisters when nothing is granted but a script is registered", async () => {
    scripting.getRegisteredContentScripts.mockResolvedValue([
      { id: "plover-buddy" },
    ]);
    await syncBuddyScript();
    expect(scripting.unregisterContentScripts).toHaveBeenCalledWith({
      ids: ["plover-buddy"],
    });
  });

  it("registers the buddy script for all sites", async () => {
    permissions.getAll.mockResolvedValue({ origins: ["<all_urls>"] });
    await syncBuddyScript();
    expect(setUninstallURL).toHaveBeenCalledWith(
      "https://tryplover.com/bye?v=1.2.3&site=all",
    );
    expect(scripting.registerContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({
        id: "plover-buddy",
        js: ["content-scripts/content.js"],
        matches: ["<all_urls>"],
      }),
    ]);
  });

  it("updates an already registered script with the new matches", async () => {
    permissions.getAll.mockResolvedValue({ origins: ["*://x.com/*"] });
    scripting.getRegisteredContentScripts.mockResolvedValue([
      { id: "plover-buddy" },
    ]);
    await syncBuddyScript();
    expect(scripting.updateContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({ matches: ["*://x.com/*"] }),
    ]);
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
  });
});

describe("registerSiteAccess", () => {
  function listeners(): { added: PermsListener; removed: PermsListener } {
    registerSiteAccess();
    return {
      added: permissions.onAdded.addListener.mock
        .calls[0]?.[0] as PermsListener,
      removed: permissions.onRemoved.addListener.mock
        .calls[0]?.[0] as PermsListener,
    };
  }

  it("re-syncs and injects into open tabs when origins are added", async () => {
    permissions.getAll.mockResolvedValue({ origins: ["*://x.com/*"] });
    tabsQuery.mockResolvedValue([{ id: 1 }, {}, { id: 3 }]);
    scripting.executeScript
      .mockRejectedValueOnce(new Error("restricted"))
      .mockResolvedValue([]);
    listeners().added({ origins: ["*://x.com/*"] });

    await vi.waitFor(() =>
      expect(scripting.executeScript).toHaveBeenCalledTimes(2),
    );
    expect(scripting.registerContentScripts).toHaveBeenCalled();
    expect(tabsQuery).toHaveBeenCalledWith({ url: ["*://x.com/*"] });
    expect(scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 3 },
      files: ["content-scripts/content.js"],
    });
  });

  it("re-applies blocking with redirects when focus mode is on", async () => {
    await updateSettings({ blocklist: ["x.com"] });
    await setLocal({ focus: makeFocus({ on: true, startedAt: 1 }) });
    permissions.getAll.mockResolvedValue({ origins: ["*://*.x.com/*"] });
    listeners().added({ origins: ["*://*.x.com/*"] });
    await vi.waitFor(() => expect(updateDynamicRules).toHaveBeenCalled());
    const arg = updateDynamicRules.mock.calls[0]?.[0] as {
      addRules: { action: { type: string } }[];
    };
    expect(arg.addRules.map((rule) => rule.action.type)).toEqual(["redirect"]);
  });

  it("leaves rules alone and keeps the buddy off a blocklist grant when blocking is off", async () => {
    await updateSettings({ blocklist: ["x.com"] });
    permissions.getAll.mockResolvedValue({ origins: ["*://*.x.com/*"] });
    listeners().added({ origins: ["*://*.x.com/*"] });
    await vi.waitFor(() =>
      expect(scripting.getRegisteredContentScripts).toHaveBeenCalled(),
    );
    await enqueue(async () => undefined);
    expect(updateDynamicRules).not.toHaveBeenCalled();
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
    expect(tabsQuery).not.toHaveBeenCalled();
  });

  it("ignores added events without origins", async () => {
    listeners().added({});
    await enqueue(async () => undefined);
    expect(permissions.getAll).not.toHaveBeenCalled();
  });

  it("re-syncs when origins are removed", async () => {
    scripting.getRegisteredContentScripts.mockResolvedValue([
      { id: "plover-buddy" },
    ]);
    listeners().removed({ origins: ["*://x.com/*"] });
    await vi.waitFor(() =>
      expect(scripting.unregisterContentScripts).toHaveBeenCalledWith({
        ids: ["plover-buddy"],
      }),
    );
  });
});

describe("openWelcome", () => {
  it("opens the welcome page in a new tab", async () => {
    const create = vi
      .spyOn(fakeBrowser.tabs, "create")
      .mockResolvedValue({} as never);
    await openWelcome();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      url: expect.stringMatching(/\/welcome\.html$/),
    });
    create.mockRestore();
  });
});

describe("siteAccess/dismissBanner", () => {
  it("snoozes the banner for a week, even when signed out", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1_000_000);
    registerSiteAccess();
    const response = await dispatch({ type: "siteAccess/dismissBanner" });
    vi.useRealTimers();
    expect(response).toEqual({ ok: true });
    expect(await getLocal("siteBannerDismissedUntil")).toBe(
      1_000_000 + DISMISS_MS,
    );
  });
});

describe("refreshBuddyInOpenTabs", () => {
  it("replaces the buddy in every open tab, even while one tab never answers", async () => {
    permissions.getAll.mockResolvedValue({ origins: ["<all_urls>"] });
    tabsQuery.mockResolvedValue([{ id: 1 }, {}, { id: 2 }, { id: 3 }]);
    scripting.executeScript
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockRejectedValueOnce(new Error("no access"));
    void refreshBuddyInOpenTabs();
    await vi.waitFor(() =>
      expect(
        scripting.executeScript.mock.calls.map(([call]) => call.target.tabId),
      ).toEqual([1, 2, 3]),
    );
  });

  it("does nothing without site access", async () => {
    await refreshBuddyInOpenTabs();
    expect(tabsQuery).not.toHaveBeenCalled();
  });
});
