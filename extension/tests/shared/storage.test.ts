import { fakeBrowser } from "wxt/testing/fake-browser";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LOCAL,
  DEFAULT_SETTINGS,
  getLocal,
  getSettings,
  isSettingsChange,
  isStateChange,
  loadLocalState,
  parseSettings,
  setLocal,
  timerConfig,
  updateSettings,
} from "@/shared/storage";

beforeEach(() => {
  fakeBrowser.reset();
});

describe("settings", () => {
  it("returns defaults on empty storage", async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toMatchObject({
      workMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      blocksPerLongBreak: 4,
      focusNudgeMinutes: 15,
      headsUpMinutes: 5,
      buddyCorner: "bottom-right",
      buddySize: "medium",
      theme: "system",
    });
  });

  it("reads stored settings saved before theme existed as system", async () => {
    await fakeBrowser.storage.sync.set({ settings: { workMinutes: 30 } });
    expect((await getSettings()).theme).toBe("system");
  });

  it("persists a patch to storage.sync under settings and keeps other defaults", async () => {
    const next = await updateSettings({ workMinutes: 50 });
    expect(next).toEqual({ ...DEFAULT_SETTINGS, workMinutes: 50 });
    const raw = await fakeBrowser.storage.sync.get("settings");
    expect((raw.settings as { workMinutes: number }).workMinutes).toBe(50);
    expect(await getSettings()).toEqual(next);
  });

  it("stays under the 8 KB sync item limit", () => {
    expect(JSON.stringify(DEFAULT_SETTINGS).length).toBeLessThan(8192);
  });

  it("derives the timer config", () => {
    expect(timerConfig(DEFAULT_SETTINGS)).toEqual({
      workMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      blocksPerLongBreak: 4,
    });
  });
});

describe("local state", () => {
  it("falls back to the default for a missing key", async () => {
    expect(await getLocal("tasks")).toEqual(DEFAULT_LOCAL.tasks);
    expect(await getLocal("timer")).toEqual(DEFAULT_LOCAL.timer);
  });

  it("round-trips a patch", async () => {
    await setLocal({ activeTaskId: "t1", blockingOn: true });
    expect(await getLocal("activeTaskId")).toBe("t1");
    expect(await getLocal("blockingOn")).toBe(true);
  });
});

describe("isSettingsChange", () => {
  it("is true only for the settings key in sync storage", () => {
    expect(isSettingsChange({ settings: {} }, "sync")).toBe(true);
    expect(isSettingsChange({ settings: {} }, "local")).toBe(false);
    expect(isSettingsChange({ timer: {} }, "sync")).toBe(false);
  });
});

describe("isStateChange", () => {
  it("is true for settings in sync and local state keys in local", () => {
    expect(isStateChange({ settings: {} }, "sync")).toBe(true);
    expect(isStateChange({ timer: {} }, "local")).toBe(true);
  });

  it("ignores other areas and keys the hook does not read", () => {
    expect(isStateChange({ googleToken: {} }, "session")).toBe(false);
    expect(isStateChange({ somethingElse: {} }, "local")).toBe(false);
    expect(isStateChange({ timer: {} }, "sync")).toBe(false);
    expect(isStateChange({ settings: {} }, "local")).toBe(false);
  });
});

describe("malformed stored data", () => {
  it("falls back per setting when a field has the wrong type", async () => {
    await fakeBrowser.storage.sync.set({
      settings: {
        workMinutes: "30",
        theme: "neon",
        buddyCorner: "top-left",
        blocklist: ["a.com", 3],
        hideEverywhere: true,
      },
    });
    expect(await getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      buddyCorner: "top-left",
      blocklist: ["a.com"],
      hideEverywhere: true,
    });
  });

  it("uses defaults when settings are not an object", () => {
    expect(parseSettings("junk")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings([1])).toEqual(DEFAULT_SETTINGS);
  });

  it("uses the default for a local key with the wrong shape", async () => {
    await fakeBrowser.storage.local.set({
      tasks: "oops",
      timer: { phase: "sideways" },
      blockingOn: "yes",
      activeTaskId: 7,
    });
    expect(await getLocal("tasks")).toEqual(DEFAULT_LOCAL.tasks);
    expect(await getLocal("timer")).toEqual(DEFAULT_LOCAL.timer);
    expect(await getLocal("blockingOn")).toBe(false);
    expect(await getLocal("activeTaskId")).toBeNull();
  });

  it("keeps well-formed tasks and drops malformed ones", async () => {
    const good = {
      id: "t1",
      title: "Write",
      steps: [{ id: "s", title: "Outline", done: false }],
      createdAt: 1,
      doneAt: null,
    };
    await fakeBrowser.storage.local.set({
      tasks: [good, { id: "t2" }, { ...good, id: "t3", steps: "x" }, null],
    });
    expect(await getLocal("tasks")).toEqual([good]);
  });

  it("loadLocalState parses every key and keeps valid values", async () => {
    await fakeBrowser.storage.local.set({
      dragHintSeen: true,
      peeks: { "a.com": 5, "b.com": "x" },
      plan: { plan: "paid", checkedAt: 4 },
      needsSignIn: 1,
    });
    const state = await loadLocalState();
    expect(state.dragHintSeen).toBe(true);
    expect(state.peeks).toEqual({ "a.com": 5 });
    expect(state.plan).toEqual({
      plan: "paid",
      checkedAt: 4,
      trialEndsAt: null,
    });
    expect(state.needsSignIn).toBe(DEFAULT_LOCAL.needsSignIn);
    expect(state.tasks).toEqual([]);
  });

  it("rejects a plan with an unknown tier", async () => {
    await fakeBrowser.storage.local.set({
      plan: { plan: "enterprise", checkedAt: 1, trialEndsAt: null },
    });
    expect(await getLocal("plan")).toEqual(DEFAULT_LOCAL.plan);
  });
});
