import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATE_PORT } from "@/features/buddy/buddy-state";
import { buildSnapshot, registerStatePort } from "@/worker/state-port";
import { DEFAULT_LOCAL } from "@/shared/storage";
import { FakePort } from "../support/port";

beforeEach(() => {
  fakeBrowser.reset();
});

describe("buildSnapshot", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1_000_000);
  });
  afterEach(() => vi.useRealTimers());

  it("carries only the buddy state, nudge text and check-in flag", async () => {
    await fakeBrowser.storage.local.set({
      "sb-abc-auth-token": { access_token: "secret" },
      tasks: [
        {
          id: "t",
          title: "Write the essay",
          steps: [{ id: "s", title: "Outline", done: false }],
          createdAt: 0,
          doneAt: null,
        },
      ],
      calendar: {
        events: [
          { id: "e", title: "Dentist", start: 2e6, end: 3e6, allDay: false },
        ],
        fetchedAt: 0,
      },
    });
    const snap = await buildSnapshot();
    expect(snap).toEqual({
      buddyState: "idle",
      nudgeText: null,
      checkInPending: false,
      awaitingStart: false,
      dragHintSeen: false,
      clock: null,
      stopwatch: null,
    });
    const json = JSON.stringify(snap);
    for (const leaked of ["secret", "Write the essay", "Outline", "Dentist"])
      expect(json).not.toContain(leaked);
  });

  it("shows the keep-going text while the Just 5 min offer is open", async () => {
    await fakeBrowser.storage.local.set({
      transient: { ...DEFAULT_LOCAL.transient, extendOffer: true },
    });
    const snap = await buildSnapshot();
    expect(snap.buddyState).toBe("nudging");
    expect(snap.nudgeText).toBe("5 minutes done. Keep going?");
  });

  it("hides the clock and flags awaitingStart while waiting for the next block", async () => {
    await fakeBrowser.storage.local.set({
      timer: {
        phase: "work",
        phaseEndsAt: 2_000_000,
        blocksCompleted: 1,
        pausedAt: 1_000_000,
      },
      transient: { ...DEFAULT_LOCAL.transient, awaitingStart: true },
    });
    expect(await buildSnapshot()).toEqual({
      buddyState: "idle",
      nudgeText: null,
      checkInPending: false,
      awaitingStart: true,
      dragHintSeen: false,
      clock: null,
      stopwatch: null,
    });
  });

  it("shows the nudge text only while the nudge window is open", async () => {
    await fakeBrowser.storage.local.set({
      transient: {
        ...DEFAULT_LOCAL.transient,
        nudgeText: "Still on it?",
        nudgeUntil: 1_000_500,
      },
    });
    expect(await buildSnapshot()).toEqual({
      buddyState: "nudging",
      nudgeText: "Still on it?",
      checkInPending: false,
      awaitingStart: false,
      dragHintSeen: false,
      clock: null,
      stopwatch: null,
    });
    vi.setSystemTime(1_000_500);
    expect((await buildSnapshot()).nudgeText).toBeNull();
  });

  it("carries the phase end time for a running timer but not the block count", async () => {
    await fakeBrowser.storage.local.set({
      timer: {
        phase: "work",
        phaseEndsAt: 1_600_000,
        blocksCompleted: 2,
        pausedAt: null,
      },
    });
    const snap = await buildSnapshot();
    expect(snap.clock).toEqual({
      phase: "work",
      phaseEndsAt: 1_600_000,
      pausedAt: null,
    });
    expect(JSON.stringify(snap)).not.toContain("blocksCompleted");
  });

  it("carries the stopwatch's times but never its task", async () => {
    const times = { startedAt: 900_000, pausedAt: null, pausedMs: 5 };
    await fakeBrowser.storage.local.set({
      stopwatch: { ...times, taskId: "t", taskTitle: "Write the essay" },
    });
    expect((await buildSnapshot()).stopwatch).toEqual(times);
  });

  it("flags a pending check-in", async () => {
    await fakeBrowser.storage.local.set({
      transient: { ...DEFAULT_LOCAL.transient, checkInPending: true },
    });
    expect(await buildSnapshot()).toEqual({
      buddyState: "nudging",
      nudgeText: null,
      checkInPending: true,
      awaitingStart: false,
      dragHintSeen: false,
      clock: null,
      stopwatch: null,
    });
  });
});

describe("registerStatePort", () => {
  let onConnect: (port: chrome.runtime.Port) => void;
  beforeEach(() => {
    vi.spyOn(fakeBrowser.runtime.onConnect, "addListener").mockImplementation(
      (fn) => void (onConnect = fn),
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it("posts a snapshot on connect and when the state it shows changes", async () => {
    registerStatePort();
    const port = new FakePort(STATE_PORT);
    onConnect(port);
    await vi.waitFor(() => expect(port.posted).toHaveLength(1));
    await fakeBrowser.storage.local.set({
      transient: { ...DEFAULT_LOCAL.transient, checkInPending: true },
    });
    await vi.waitFor(() => expect(port.posted).toHaveLength(2));
    expect(port.posted[1]).toEqual({
      buddyState: "nudging",
      nudgeText: null,
      checkInPending: true,
      awaitingStart: false,
      dragHintSeen: false,
      clock: null,
      stopwatch: null,
    });
  });

  it("stays quiet when a change is not part of the snapshot", async () => {
    registerStatePort();
    const port = new FakePort(STATE_PORT);
    onConnect(port);
    await vi.waitFor(() => expect(port.posted).toHaveLength(1));
    const read = vi.spyOn(fakeBrowser.storage.local, "get");
    await fakeBrowser.storage.local.set({
      usage: { outbox: [], lastOpened: { popup: 1 } },
      sessions: [],
    });
    expect(read).not.toHaveBeenCalled();
    await fakeBrowser.storage.local.set({ dragHintSeen: true });
    await vi.waitFor(() => expect(port.posted).toHaveLength(2));
    expect(port.posted[1]).toMatchObject({ dragHintSeen: true });
  });

  it("re-posts when a nudge window expires so the blob calms down", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      await fakeBrowser.storage.local.set({
        transient: {
          ...DEFAULT_LOCAL.transient,
          nudgeText: "Still on it?",
          nudgeUntil: 1_000_300,
        },
      });
      registerStatePort();
      const port = new FakePort(STATE_PORT);
      onConnect(port);
      await vi.advanceTimersByTimeAsync(0);
      expect(port.posted).toHaveLength(1);
      expect(port.posted[0]).toMatchObject({ buddyState: "nudging" });

      await vi.advanceTimersByTimeAsync(300);
      expect(port.posted).toHaveLength(2);
      expect(port.posted[1]).toEqual({
        buddyState: "idle",
        nudgeText: null,
        checkInPending: false,
        awaitingStart: false,
        dragHintSeen: false,
        clock: null,
        stopwatch: null,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  describe("Insights access", () => {
    function request(url: string) {
      registerStatePort();
      const port = new FakePort("plover-insights", url);
      onConnect(port);
      return port;
    }

    it("serves the History page and disconnects every other sender", () => {
      expect(
        request("https://example.com/task-history.html").disconnect,
      ).toHaveBeenCalled();
      expect(
        request(fakeBrowser.runtime.getURL("/popup.html")).disconnect,
      ).toHaveBeenCalled();
      expect(
        request(fakeBrowser.runtime.getURL("/task-history.html")).disconnect,
      ).not.toHaveBeenCalled();
    });

    it("reads the effective plan for each request from History", async () => {
      const port = request(fakeBrowser.runtime.getURL("/task-history.html"));
      port.send(3);
      await vi.waitFor(() =>
        expect(port.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            paid: false,
            days: expect.objectContaining({ length: 7 }),
          }),
        ),
      );
      await fakeBrowser.storage.local.set({
        plan: { plan: "paid", checkedAt: Date.now() },
      });
      port.send(0);
      await vi.waitFor(() =>
        expect(port.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            paid: true,
            days: expect.objectContaining({ length: 28 }),
          }),
        ),
      );
      port.send(-1);
      expect(port.disconnect).toHaveBeenCalled();
    });
  });

  it("ignores ports with other names", async () => {
    vi.useFakeTimers();
    try {
      registerStatePort();
      const port = new FakePort("other");
      onConnect(port);
      await vi.advanceTimersByTimeAsync(10);
      expect(port.posted).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
