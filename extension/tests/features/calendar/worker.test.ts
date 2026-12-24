import { makeFocus } from "../../support/factories";
import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/auth/session", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/session")>()),
  isSignedIn: async () => true,
}));
import { dispatch } from "@/worker/controller";
import { registerFocusHandlers } from "@/features/focus/worker";
import { registerTimerHandlers } from "@/features/timer/worker";
import { registerCalendarHandlers } from "@/features/calendar/worker";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";

const MIN = 60_000;
const REDIRECT = "https://abc.chromiumapp.org/";
const launchWebAuthFlow = vi.fn();
const fetchMock = vi.fn();
const sessionToken = async () =>
  (await fakeBrowser.storage.session.get("googleToken"))["googleToken"] ?? null;

const redirectWith = (token: string, expiresIn = 3599) =>
  `${REDIRECT}#access_token=${token}&token_type=Bearer&expires_in=${expiresIn}`;

const apiEvent = (id: string, title: string, start: number, mins = 30) => ({
  id,
  summary: title,
  start: { dateTime: new Date(start).toISOString() },
  end: { dateTime: new Date(start + mins * MIN).toISOString() },
});

function respondWith(items: unknown[]) {
  fetchMock.mockResolvedValue(Response.json({ items }));
}

async function fireAlarm(name: string) {
  const alarm = await fakeBrowser.alarms.get(name);
  await fakeBrowser.alarms.onAlarm.trigger(
    alarm ?? { name, scheduledTime: Date.now(), persistAcrossSessions: false },
  );
}

beforeEach(() => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  launchWebAuthFlow.mockReset();
  fetchMock.mockReset();
  respondWith([]);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("WXT_GOOGLE_CLIENT_ID", "cid");
  Object.assign(fakeBrowser.identity, {
    launchWebAuthFlow,
    getRedirectURL: () => REDIRECT,
  });
  Object.assign(fakeBrowser, {
    declarativeNetRequest: {
      getDynamicRules: async () => [],
      updateDynamicRules: async () => undefined,
    },
    permissions: { getAll: async () => ({ origins: [] }) },
  });
  registerTimerHandlers();
  registerFocusHandlers();
  registerCalendarHandlers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("calendar/connect", () => {
  it("runs the implicit flow, stores the token, connects and schedules refresh", async () => {
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([apiEvent("a", "Stand-up", T0 + 40 * MIN)]);

    expect(await dispatch({ type: "calendar/connect" })).toEqual({ ok: true });

    const call = launchWebAuthFlow.mock.calls[0]?.[0] as {
      url: string;
      interactive: boolean;
    };
    expect(call.interactive).toBe(true);
    const parsedUrl = new URL(call.url);
    expect(parsedUrl.origin + parsedUrl.pathname).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(Object.fromEntries(parsedUrl.searchParams)).toEqual({
      client_id: "cid",
      response_type: "token",
      redirect_uri: REDIRECT,
      scope: "https://www.googleapis.com/auth/calendar.readonly",
    });
    expect(await sessionToken()).toEqual({
      accessToken: "tok",
      expiresAt: T0 + 3599_000,
    });
    expect(
      (await fakeBrowser.storage.local.get("googleToken"))["googleToken"],
    ).toBeUndefined();
    expect(await getLocal("calendarConnected")).toBe(true);
    expect((await getLocal("calendar")).events).toHaveLength(1);
    expect(
      (await fakeBrowser.alarms.get("calendar-refresh"))?.periodInMinutes,
    ).toBe(15);
  });

  it("leaves state unchanged when the window is closed or has no token", async () => {
    launchWebAuthFlow.mockResolvedValue(undefined);
    expect((await dispatch({ type: "calendar/connect" })).ok).toBe(false);
    launchWebAuthFlow.mockResolvedValue(`${REDIRECT}#error=access_denied`);
    expect((await dispatch({ type: "calendar/connect" })).ok).toBe(false);
    launchWebAuthFlow.mockRejectedValue(new Error("closed"));
    expect((await dispatch({ type: "calendar/connect" })).ok).toBe(false);
    expect(await getLocal("calendarConnected")).toBe(false);
    expect(await sessionToken()).toBeNull();
  });

  it("does not hold the queue while the interactive flow is open", async () => {
    let finish: (v: string) => void = () => undefined;
    launchWebAuthFlow.mockReturnValue(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    );
    const connecting = dispatch({ type: "calendar/connect" });
    const other = await dispatch({ type: "calendar/disconnect" });
    expect(other.ok).toBe(true);
    finish(redirectWith("tok"));
    await connecting;
  });
});

describe("calendar-refresh", () => {
  async function connected(expiresIn = 3599) {
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok", expiresIn));
    await dispatch({ type: "calendar/connect" });
    launchWebAuthFlow.mockReset();
    fetchMock.mockClear();
  }

  it("uses the cached token while valid", async () => {
    await connected();
    respondWith([apiEvent("a", "A", T0 + 20 * MIN)]);
    await fireAlarm("calendar-refresh");
    expect(launchWebAuthFlow).not.toHaveBeenCalled();
    expect((await getLocal("calendar")).events[0]?.id).toBe("a");
  });

  it("refreshes an expired token non-interactively", async () => {
    await connected(60);
    vi.setSystemTime(T0 + 10 * MIN);
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok2"));
    await fireAlarm("calendar-refresh");
    expect(launchWebAuthFlow).toHaveBeenCalledWith(
      expect.objectContaining({
        interactive: false,
        timeoutMsForNonInteractive: 10_000,
      }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as {
      headers: Record<string, string>;
    };
    expect(init.headers["Authorization"]).toBe("Bearer tok2");
  });

  it("disconnects when silent re-auth has failed for over a day", async () => {
    await connected(60);
    vi.setSystemTime(T0 + 25 * 60 * MIN);
    launchWebAuthFlow.mockRejectedValue(new Error("interaction required"));
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(false);
    expect(await sessionToken()).toBeNull();
    expect((await getLocal("calendar")).events).toEqual([]);
  });

  it("starts the staleness clock at connect when the first fetch fails", async () => {
    fetchMock.mockResolvedValue(new Response("down", { status: 503 }));
    await connected(60);
    launchWebAuthFlow.mockRejectedValue(new Error("offline"));
    vi.setSystemTime(T0 + 2 * 60 * MIN);
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(true);
    vi.setSystemTime(T0 + 25 * 60 * MIN);
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(false);
  });

  it("keeps the connection when silent re-auth fails for a transient reason", async () => {
    await connected(60);
    vi.setSystemTime(T0 + 10 * MIN);
    const before = await getLocal("calendar");
    launchWebAuthFlow.mockRejectedValue(new Error("network error"));
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(true);
    expect(await getLocal("calendar")).toEqual(before);
    expect(
      (await fakeBrowser.alarms.get("calendar-refresh"))?.periodInMinutes,
    ).toBe(15);
  });

  it("on 401 retries once silently, then disconnects if that fails", async () => {
    await connected();
    fetchMock.mockResolvedValue(new Response("no", { status: 401 }));
    launchWebAuthFlow.mockRejectedValue(new Error("interaction required"));
    await fireAlarm("calendar-refresh");
    expect(launchWebAuthFlow).toHaveBeenCalledTimes(1);
    expect(await getLocal("calendarConnected")).toBe(false);
    expect(await sessionToken()).toBeNull();
  });

  it("on 401 recovers with a silently obtained token", async () => {
    await connected();
    fetchMock
      .mockResolvedValueOnce(new Response("no", { status: 401 }))
      .mockResolvedValueOnce(
        Response.json({ items: [apiEvent("b", "B", T0 + 20 * MIN)] }),
      );
    launchWebAuthFlow.mockResolvedValue(redirectWith("fresh"));
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(true);
    expect((await getLocal("calendar")).events[0]?.id).toBe("b");
  });

  it("does not hold the queue while fetching", async () => {
    await connected();
    let finish: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
    );
    const refreshing = fireAlarm("calendar-refresh");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect((await dispatch({ type: "calendar/disconnect" })).ok).toBe(true);
    finish(Response.json({ items: [apiEvent("a", "A", T0 + 20 * MIN)] }));
    await refreshing;
    expect(await getLocal("calendarConnected")).toBe(false);
    expect((await getLocal("calendar")).events).toEqual([]);
  });

  it("keeps connected and the cache on a transient network error", async () => {
    await connected();
    respondWith([apiEvent("a", "A", T0 + 20 * MIN)]);
    await fireAlarm("calendar-refresh");
    fetchMock.mockRejectedValue(new Error("offline"));
    await fireAlarm("calendar-refresh");
    expect(await getLocal("calendarConnected")).toBe(true);
    expect((await getLocal("calendar")).events).toHaveLength(1);
  });

  it("does not wipe a newly completed connect when a stale refresh disconnects", async () => {
    await connected();
    let finishStale: (r: Response) => void = () => undefined;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        finishStale = resolve;
      }),
    );

    const refreshing = fireAlarm("calendar-refresh");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    launchWebAuthFlow.mockResolvedValueOnce(redirectWith("fresh-tok"));
    fetchMock.mockResolvedValueOnce(
      Response.json({ items: [apiEvent("b", "Fresh", T0 + 20 * MIN)] }),
    );
    expect(await dispatch({ type: "calendar/connect" })).toEqual({ ok: true });

    launchWebAuthFlow.mockRejectedValueOnce(new Error("interaction required"));
    finishStale(new Response("no", { status: 401 }));
    await refreshing;

    expect(await getLocal("calendarConnected")).toBe(true);
    expect(await sessionToken()).toMatchObject({ accessToken: "fresh-tok" });
    expect((await getLocal("calendar")).events[0]?.id).toBe("b");
  });

  it("does not wipe a newly completed connect when a stale silent re-auth fails", async () => {
    await connected(60);
    vi.setSystemTime(T0 + 10 * MIN);
    let failSilent: (e: Error) => void = () => undefined;
    launchWebAuthFlow.mockReturnValueOnce(
      new Promise<string>((_, reject) => {
        failSilent = reject;
      }),
    );

    const refreshing = fireAlarm("calendar-refresh");
    await vi.waitFor(() => expect(launchWebAuthFlow).toHaveBeenCalledTimes(1));

    launchWebAuthFlow.mockResolvedValueOnce(redirectWith("fresh-tok"));
    fetchMock.mockResolvedValueOnce(
      Response.json({ items: [apiEvent("c", "Fresh", T0 + 20 * MIN)] }),
    );
    expect(await dispatch({ type: "calendar/connect" })).toEqual({ ok: true });

    failSilent(new Error("interaction required"));
    await refreshing;

    expect(await getLocal("calendarConnected")).toBe(true);
    expect(await sessionToken()).toMatchObject({ accessToken: "fresh-tok" });
    expect((await getLocal("calendar")).events[0]?.id).toBe("c");
  });
});

describe("calendar/disconnect", () => {
  it("clears token, cache, alarms and connected flag", async () => {
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([apiEvent("a", "A", T0 + 20 * MIN)]);
    await dispatch({ type: "calendar/connect" });
    await dispatch({ type: "calendar/disconnect" });
    expect(await sessionToken()).toBeNull();
    expect(await getLocal("calendarConnected")).toBe(false);
    expect((await getLocal("calendar")).events).toEqual([]);
    expect(await fakeBrowser.alarms.get("calendar-refresh")).toBeUndefined();
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
  });
});

describe("calendar/dismissHint", () => {
  it("remembers the dismissal", async () => {
    expect(await getLocal("calendarHintDismissed")).toBe(false);
    expect(await dispatch({ type: "calendar/dismissHint" })).toEqual({
      ok: true,
    });
    expect(await getLocal("calendarHintDismissed")).toBe(true);
  });
});

describe("heads-up", () => {
  async function connectWithEvent(startOffset: number, allDay = false) {
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([
      allDay
        ? {
            id: "d",
            summary: "Holiday",
            start: { date: "2026-10-27" },
            end: { date: "2026-10-28" },
          }
        : apiEvent("a", "Stand-up", T0 + startOffset),
    ]);
    await dispatch({ type: "calendar/connect" });
  }

  it("during focus, schedules the alarm 5 min before and nudges", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    const alarm = await fakeBrowser.alarms.get("calendar-headsup");
    expect(alarm?.scheduledTime).toBe(T0 + 15 * MIN);

    vi.setSystemTime(T0 + 15 * MIN);
    await fireAlarm("calendar-headsup");
    const transient = await getLocal("transient");
    expect(transient.nudgeText).toBe("Stand-up starts in 5 min");
    expect(transient.nudgeUntil).toBe(T0 + 16 * MIN);
  });

  it("shows time remaining when the five-minute alert fires three minutes late", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    vi.setSystemTime(T0 + 18 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBe(
      "Stand-up starts in 2 min",
    );
  });

  it("uses the heads-up lead from settings", async () => {
    await updateSettings({ headsUpMinutes: 10 });
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    const alarm = await fakeBrowser.alarms.get("calendar-headsup");
    expect(alarm?.scheduledTime).toBe(T0 + 10 * MIN);
    vi.setSystemTime(T0 + 10 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBe(
      "Stand-up starts in 10 min",
    );
  });

  it("schedules no heads-up when the lead is off", async () => {
    await updateSettings({ headsUpMinutes: 0 });
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
  });

  it("reschedules the heads-up when the lead changes", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    await updateSettings({ headsUpMinutes: 10 });
    await vi.waitFor(async () =>
      expect(
        (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
      ).toBe(T0 + 10 * MIN),
    );
    await updateSettings({ headsUpMinutes: 0 });
    await vi.waitFor(async () =>
      expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined(),
    );
  });

  it("targets the next upcoming event, not one already in progress", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([
      apiEvent("run", "Running", T0 - 10 * MIN, 60),
      apiEvent("later", "Later", T0 + 30 * MIN),
    ]);
    await dispatch({ type: "calendar/connect" });
    const alarm = await fakeBrowser.alarms.get("calendar-headsup");
    expect(alarm?.scheduledTime).toBe(T0 + 25 * MIN);
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBe(
      "Later starts in 5 min",
    );
  });

  it("does nothing if focus ended before the alarm fired", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(20 * MIN);
    await setLocal({ focus: makeFocus({ on: false, startedAt: null }) });
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });

  it("is not scheduled outside focus, for past alarm times, or all-day events", async () => {
    await connectWithEvent(20 * MIN);
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    await connectWithEvent(3 * MIN);
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
    await connectWithEvent(0, true);
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
  });

  it("does not nudge for a far-future event when the alarm fires late, and reschedules for it", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([
      apiEvent("a", "Morning Stand-up", T0 + 20 * MIN),
      apiEvent("b", "Afternoon Sync", T0 + 260 * MIN),
    ]);
    await dispatch({ type: "calendar/connect" });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);

    // Alarm fires late after Event A has already started (Event B is 4 hours away)
    vi.setSystemTime(T0 + 20 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBeNull();
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 255 * MIN);
  });

  it("skips an event already inside the heads-up window and schedules the next one", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([
      apiEvent("a", "Soon", T0 + 2 * MIN),
      apiEvent("b", "Next", T0 + 10 * MIN),
    ]);
    await dispatch({ type: "calendar/connect" });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 5 * MIN);
  });

  it("nudges for the current event and schedules the next heads-up alarm", async () => {
    await setLocal({ focus: makeFocus({ on: true, startedAt: T0 }) });
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([
      apiEvent("a", "First", T0 + 20 * MIN),
      apiEvent("b", "Second", T0 + 50 * MIN),
    ]);
    await dispatch({ type: "calendar/connect" });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);

    vi.setSystemTime(T0 + 15 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBe(
      "First starts in 5 min",
    );
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 45 * MIN);
  });
});

describe("meeting-aware work blocks", () => {
  async function connectWithEvent(startOffset: number) {
    launchWebAuthFlow.mockResolvedValue(redirectWith("tok"));
    respondWith([apiEvent("a", "Stand-up", T0 + startOffset)]);
    await dispatch({ type: "calendar/connect" });
  }

  async function seedTask() {
    await setLocal({
      tasks: [
        {
          id: "t1",
          title: "T",
          createdAt: T0,
          doneAt: null,
          steps: [{ id: "s1", title: "Step", done: false }],
        },
      ],
      activeTaskId: "t1",
    });
  }

  it("schedules the heads-up for a running work block outside focus and clears it on stop", async () => {
    await connectWithEvent(20 * MIN);
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
    await dispatch({ type: "timer/start" });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);
    await dispatch({ type: "timer/stop" });
    expect(await fakeBrowser.alarms.get("calendar-headsup")).toBeUndefined();
  });

  it("schedules the heads-up when focus turns on with no timer running", async () => {
    await connectWithEvent(20 * MIN);
    await dispatch({ type: "focus/set", on: true });
    expect((await getLocal("timer")).phase).toBe("idle");
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);
  });

  it("keeps the heads-up for a running block when focus ends", async () => {
    await connectWithEvent(20 * MIN);
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "focus/set", on: true });
    await dispatch({ type: "focus/set", on: false });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 15 * MIN);
  });

  it("does not nudge when the block is paused at fire time", async () => {
    await connectWithEvent(20 * MIN);
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/pause" });
    vi.setSystemTime(T0 + 15 * MIN);
    await fireAlarm("calendar-headsup");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });

  it("re-arms the heads-up on resume after the alarm was lost while paused", async () => {
    await connectWithEvent(40 * MIN);
    await dispatch({ type: "timer/start" });
    await dispatch({ type: "timer/pause" });
    await fakeBrowser.alarms.clear("calendar-headsup");
    vi.setSystemTime(T0 + 2 * MIN);
    await dispatch({ type: "timer/resume" });
    expect(
      (await fakeBrowser.alarms.get("calendar-headsup"))?.scheduledTime,
    ).toBe(T0 + 35 * MIN);
  });

  it("parks the task instead of starting a break that runs into a meeting", async () => {
    await seedTask();
    await connectWithEvent(28 * MIN);
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("timer")).phase).toBe("idle");
    const tasks = await getLocal("tasks");
    expect(tasks[0]?.parked).toBeTruthy();
    expect(await getLocal("activeTaskId")).toBeNull();
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(true);
    expect(transient.nudgeText).toBe("Stand-up is next. Saved for later.");
    expect(
      Object.keys(fakeBrowser.notifications.getAllCreateOptions()),
    ).toContain("checkin");
  });

  it("starts the break normally when the meeting is further out", async () => {
    await seedTask();
    await connectWithEvent(60 * MIN);
    await dispatch({ type: "timer/start" });
    vi.setSystemTime(T0 + 25 * MIN);
    await fireAlarm("timer-phase");
    expect((await getLocal("timer")).phase).toBe("shortBreak");
    expect(await getLocal("activeTaskId")).toBe("t1");
    expect((await getLocal("transient")).nudgeText).toBeNull();
  });
});
