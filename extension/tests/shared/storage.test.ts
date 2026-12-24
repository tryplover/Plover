import { makeFocus } from "../support/factories";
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
  migrateLegacyLocal,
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

  it("keeps unknown keys a newer version stored and repairs known ones", async () => {
    await fakeBrowser.storage.sync.set({
      settings: { ...DEFAULT_SETTINGS, futureKey: 1, workMinutes: "junk" },
    });
    await updateSettings({ theme: "light" });
    const raw = await fakeBrowser.storage.sync.get("settings");
    expect(raw.settings).toEqual({
      ...DEFAULT_SETTINGS,
      futureKey: 1,
      theme: "light",
    });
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
    await setLocal({ activeTaskId: "t1", calendarConnected: true });
    expect(await getLocal("activeTaskId")).toBe("t1");
    expect(await getLocal("calendarConnected")).toBe(true);
  });
});

describe("migrateLegacyLocal", () => {
  const NOW = 1_700_000_000_000;

  async function storedKeys(): Promise<string[]> {
    return Object.keys(await fakeBrowser.storage.local.get(null));
  }

  it("turns old manual blocking into focus mode so blocking stays on", async () => {
    await fakeBrowser.storage.local.set({
      blockingOn: true,
      focus: { on: false, startedAt: null },
    });
    await migrateLegacyLocal(NOW);
    expect(await getLocal("focus")).toEqual(
      makeFocus({ on: true, startedAt: NOW }),
    );
    expect(await storedKeys()).not.toContain("blockingOn");
  });

  it("keeps a running focus session and drops its manual flag", async () => {
    await fakeBrowser.storage.local.set({
      blockingOn: true,
      focus: { on: true, startedAt: NOW - 5, manualBlocking: true },
    });
    await migrateLegacyLocal(NOW);
    expect(await fakeBrowser.storage.local.get("focus")).toEqual({
      focus: makeFocus({ on: true, startedAt: NOW - 5 }),
    });
    expect(await storedKeys()).not.toContain("blockingOn");
  });

  it("leaves focus off when blocking was off", async () => {
    await fakeBrowser.storage.local.set({ blockingOn: false });
    await migrateLegacyLocal(NOW);
    expect((await getLocal("focus")).on).toBe(false);
    expect(await storedKeys()).not.toContain("blockingOn");
  });

  it("does nothing when there is no old blocking flag", async () => {
    await fakeBrowser.storage.local.set({ activeTaskId: "t1" });
    await migrateLegacyLocal(NOW);
    expect(await storedKeys()).toEqual(["activeTaskId"]);
  });

  it("converges when run again", async () => {
    await fakeBrowser.storage.local.set({ blockingOn: true });
    await migrateLegacyLocal(NOW);
    await migrateLegacyLocal(NOW + 1);
    expect(await getLocal("focus")).toEqual(
      makeFocus({ on: true, startedAt: NOW }),
    );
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
      calendarConnected: "yes",
      activeTaskId: 7,
    });
    expect(await getLocal("tasks")).toEqual(DEFAULT_LOCAL.tasks);
    expect(await getLocal("timer")).toEqual(DEFAULT_LOCAL.timer);
    expect(await getLocal("calendarConnected")).toBe(false);
    expect(await getLocal("activeTaskId")).toBeNull();
  });

  const GOOD_TASK = {
    id: "t1",
    title: "Write",
    steps: [{ id: "s", title: "Outline", done: false }],
    createdAt: 1,
    doneAt: null,
  };

  it("keeps a task saved by an older version that lacks a field", async () => {
    const old: Partial<typeof GOOD_TASK> = { ...GOOD_TASK };
    delete old.createdAt;
    await fakeBrowser.storage.local.set({ tasks: [old] });
    expect(await getLocal("tasks")).toEqual([{ ...GOOD_TASK, createdAt: 0 }]);
  });

  it("keeps a running timer that lacks a newer field", async () => {
    await fakeBrowser.storage.local.set({
      timer: { phase: "work", phaseEndsAt: 9_000, pausedAt: null },
    });
    expect(await getLocal("timer")).toEqual({
      phase: "work",
      phaseEndsAt: 9_000,
      blocksCompleted: 0,
      pausedAt: null,
    });
  });

  it("keeps a task with one wrong-typed field and defaults that field", async () => {
    await fakeBrowser.storage.local.set({
      tasks: [{ ...GOOD_TASK, title: 42, steps: "x" }],
    });
    expect(await getLocal("tasks")).toEqual([
      { ...GOOD_TASK, title: "", steps: [] },
    ]);
  });

  it("drops a task without an id and keeps the rest", async () => {
    const noId: Partial<typeof GOOD_TASK> = { ...GOOD_TASK };
    delete noId.id;
    await fakeBrowser.storage.local.set({
      tasks: [noId, null, GOOD_TASK, { ...GOOD_TASK, id: 5 }],
    });
    expect(await getLocal("tasks")).toEqual([GOOD_TASK]);
  });

  it("keeps a step with a wrong field and a session missing one", async () => {
    await fakeBrowser.storage.local.set({
      tasks: [{ ...GOOD_TASK, steps: [{ id: "s", title: "A", done: "no" }] }],
      sessions: [{ id: "x", phase: "work", startedAt: 1, endedAt: 2 }],
    });
    expect((await getLocal("tasks"))[0]?.steps).toEqual([
      { id: "s", title: "A", done: false },
    ]);
    expect(await getLocal("sessions")).toEqual([
      {
        id: "x",
        taskId: null,
        phase: "work",
        startedAt: 1,
        endedAt: 2,
        completed: false,
      },
    ]);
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

  it("defaults a plan with an unknown tier but keeps its other fields", async () => {
    await fakeBrowser.storage.local.set({
      plan: { plan: "enterprise", checkedAt: 1, trialEndsAt: null },
    });
    expect(await getLocal("plan")).toEqual({
      plan: "free",
      checkedAt: 1,
      trialEndsAt: null,
    });
  });
});

describe("stored focus", () => {
  const UNLOCK = {
    goal: { kind: "peek", domain: "a.com", minutes: 5 },
    steps: [
      { kind: "wait", seconds: 30 },
      { kind: "copy", text: "words" },
      { kind: "sum", left: 123, right: 456 },
    ],
    total: 3,
    stepStartedAt: 1,
  } as const;

  const stored = async (focus: unknown) => {
    await fakeBrowser.storage.local.set({ focus });
    return getLocal("focus");
  };

  it("reads an unlock back unchanged", async () => {
    const focus = makeFocus({
      on: true,
      startedAt: 1,
      heldSites: ["a.com"],
      unlocksUsed: 2,
      unlock: { ...UNLOCK, steps: [...UNLOCK.steps] },
    });
    expect(await stored(focus)).toEqual(focus);
  });

  it("fills the new fields of an older install", async () => {
    expect(await stored({ on: true, startedAt: 1 })).toEqual(
      makeFocus({ on: true, startedAt: 1 }),
    );
  });

  it.each([
    ["a broken step", { ...UNLOCK, steps: [{ kind: "sum", left: 1 }] }],
    [
      "one unknown step among good ones",
      { ...UNLOCK, steps: [...UNLOCK.steps, { kind: "skip" }] },
    ],
    ["a broken goal", { ...UNLOCK, goal: { kind: "peek" } }],
    ["no step list", { ...UNLOCK, steps: "none" }],
  ])("drops an unlock with %s but keeps focus on", async (_name, unlock) => {
    expect(await stored({ on: true, startedAt: 1, unlock })).toEqual(
      makeFocus({ on: true, startedAt: 1 }),
    );
  });
});
