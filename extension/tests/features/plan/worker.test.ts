import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sb = vi.hoisted(() => ({
  getSession: vi.fn(),
  maybeSingle: vi.fn(),
  from: vi.fn(),
  eq: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const query = {
      select: () => query,
      eq: (col: string, value: string) => {
        sb.eq(col, value);
        return query;
      },
      abortSignal: () => query,
      maybeSingle: sb.maybeSingle,
    };
    return {
      auth: { getSession: sb.getSession },
      from: (table: string) => {
        sb.from(table);
        return query;
      },
    };
  },
}));

import {
  PLAN_GRACE_MS,
  PLAN_REFRESH_MINUTES,
  TRIAL_MS,
  FREE_PLAN,
  trialEndedNoticeVisible,
} from "@/features/plan/limits";
import {
  PLAN_ALARM,
  fetchPlan,
  reconcilePlan,
  registerPlanHandlers,
  storePlan,
} from "@/features/plan/worker";
import { getLocal, setLocal } from "@/shared/storage";
import { dispatch } from "@/worker/controller";

async function signIn(on: boolean) {
  await fakeBrowser.storage.local.remove("sb-x-auth-token");
  if (on) await fakeBrowser.storage.local.set({ "sb-x-auth-token": "{}" });
  await setLocal({ needsSignIn: !on });
}

function profile(plan: unknown) {
  sb.maybeSingle.mockResolvedValue({ data: { plan }, error: null });
}

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  Object.values(sb).forEach((mock) => mock.mockReset());
  sb.getSession.mockResolvedValue({
    data: { session: { user: { id: "user-1" } } },
    error: null,
  });
  registerPlanHandlers();
  await signIn(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("fetchPlan", () => {
  it("reads the signed-in user's profiles row", async () => {
    profile("paid");
    expect(await fetchPlan()).toEqual({
      kind: "ok",
      plan: "paid",
      trialEndsAt: null,
      userId: "user-1",
    });
    expect(sb.from).toHaveBeenCalledWith("profiles");
    expect(sb.eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("treats a missing row as free", async () => {
    sb.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await fetchPlan()).toEqual({
      kind: "ok",
      plan: "free",
      trialEndsAt: null,
      userId: "user-1",
    });
  });

  it("is signedOut without a session and never calls Supabase", async () => {
    await signIn(false);
    expect(await fetchPlan()).toEqual({ kind: "signedOut" });
    expect(sb.getSession).not.toHaveBeenCalled();
  });

  it("is signedOut when Supabase has no session", async () => {
    sb.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await fetchPlan()).toEqual({ kind: "signedOut" });
  });

  it("fails on a query error, a session error or a throw", async () => {
    sb.maybeSingle.mockResolvedValue({ data: null, error: { message: "x" } });
    expect(await fetchPlan()).toEqual({ kind: "failed" });
    sb.getSession.mockResolvedValue({
      data: { session: null },
      error: { message: "offline" },
    });
    expect(await fetchPlan()).toEqual({ kind: "failed" });
    sb.getSession.mockRejectedValue(new Error("network"));
    expect(await fetchPlan()).toEqual({ kind: "failed" });
  });
});

describe("trial", () => {
  it("reads the end from the account's created_at", async () => {
    profile("free");
    const created = "2026-12-01T00:00:00.000Z";
    sb.getSession.mockResolvedValue({
      data: { session: { user: { id: "user-1", created_at: created } } },
      error: null,
    });
    expect(await fetchPlan()).toEqual({
      kind: "ok",
      plan: "free",
      trialEndsAt: Date.parse(created) + TRIAL_MS,
      userId: "user-1",
    });
  });
});

describe("plan/refresh", () => {
  it("stores the fetched plan with checkedAt", async () => {
    profile("paid");
    const response = await dispatch({ type: "plan/refresh" });
    expect(response).toEqual({
      ok: true,
      data: { plan: "paid", checkedAt: T0, trialEndsAt: null },
    });
    expect(await getLocal("plan")).toEqual({
      plan: "paid",
      checkedAt: T0,
      trialEndsAt: null,
    });
  });

  it("works while signed out and stores free", async () => {
    await setLocal({
      plan: { plan: "paid", checkedAt: T0 - 1, trialEndsAt: null },
    });
    await signIn(false);
    expect((await dispatch({ type: "plan/refresh" })).ok).toBe(true);
    expect(await getLocal("plan")).toEqual({
      plan: "free",
      checkedAt: T0,
      trialEndsAt: null,
    });
  });

  it("keeps the last plan when the read fails within the grace period", async () => {
    await setLocal({
      plan: { plan: "paid", checkedAt: T0 - 1000, trialEndsAt: null },
    });
    sb.getSession.mockRejectedValue(new Error("offline"));
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("plan")).toEqual({
      plan: "paid",
      checkedAt: T0 - 1000,
      trialEndsAt: null,
    });
  });

  it("falls back to free when the read fails after the grace period", async () => {
    const old = T0 - PLAN_GRACE_MS - 1;
    await setLocal({
      plan: { plan: "paid", checkedAt: old, trialEndsAt: null },
    });
    sb.getSession.mockRejectedValue(new Error("offline"));
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("plan")).toEqual({
      plan: "free",
      checkedAt: old,
      trialEndsAt: null,
    });
  });

  it("defaults to free before any check", async () => {
    expect(await getLocal("plan")).toEqual({
      plan: "free",
      checkedAt: 0,
      trialEndsAt: null,
    });
  });
});

describe("refresh triggers", () => {
  it("reconcilePlan arms the 6-hour alarm and refreshes", async () => {
    profile("paid");
    await reconcilePlan();
    expect((await fakeBrowser.alarms.get(PLAN_ALARM))?.periodInMinutes).toBe(
      PLAN_REFRESH_MINUTES,
    );
    expect((await getLocal("plan")).plan).toBe("paid");
  });

  it("the alarm refreshes the plan", async () => {
    profile("paid");
    await fakeBrowser.alarms.onAlarm.trigger({
      name: PLAN_ALARM,
      scheduledTime: T0,
      persistAcrossSessions: false,
    } as never);
    await vi.waitFor(async () =>
      expect((await getLocal("plan")).plan).toBe("paid"),
    );
  });
});

describe("trialSeen and the trial-ended notice", () => {
  function created(offsetMs: number, id = "user-1") {
    sb.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            id,
            created_at: new Date(T0 + offsetMs).toISOString(),
          },
        },
      },
      error: null,
    });
  }

  it("sets trialSeen while the trial runs and keeps it after it ends", async () => {
    profile("free");
    created(-1000);
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(true);
    vi.setSystemTime(T0 + TRIAL_MS + 1);
    await dispatch({ type: "plan/refresh" });
    expect((await getLocal("plan")).plan).toBe("free");
    expect(await getLocal("trialSeen")).toBe(true);
  });

  it("never sets trialSeen for an account whose trial ended before it saw one", async () => {
    profile("free");
    created(-TRIAL_MS - 1000);
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(false);
  });

  it("clears trialSeen when profiles.plan is paid", async () => {
    await setLocal({ trialSeen: true });
    profile("paid");
    created(-1000);
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(false);
  });

  it("plan/dismissTrialNotice sets the flag", async () => {
    expect(await getLocal("trialEndNoticeDismissed")).toBe(false);
    expect(await dispatch({ type: "plan/dismissTrialNotice" })).toEqual({
      ok: true,
    });
    expect(await getLocal("trialEndNoticeDismissed")).toBe(true);
  });

  async function noticeVisible() {
    return trialEndedNoticeVisible(
      {
        trialSeen: await getLocal("trialSeen"),
        trialEndNoticeDismissed: await getLocal("trialEndNoticeDismissed"),
        plan: await getLocal("plan"),
      },
      Date.now(),
    );
  }

  it("a different account's refresh resets the inherited flags", async () => {
    await setLocal({
      trialNoticeOwner: "a",
      trialSeen: true,
      trialEndNoticeDismissed: true,
    });
    profile("free");
    created(-TRIAL_MS - 8 * 24 * 60 * 60 * 1000, "b");
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(false);
    expect(await getLocal("trialEndNoticeDismissed")).toBe(false);
    expect(await getLocal("trialNoticeOwner")).toBe("b");
    expect(await noticeVisible()).toBe(false);
  });

  it("the same account keeps its trial notice across sign-out", async () => {
    profile("free");
    created(-1000, "a");
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(true);
    expect(await getLocal("trialNoticeOwner")).toBe("a");
    await setLocal({ needsSignIn: true });
    await storePlan(FREE_PLAN);
    await signIn(true);
    vi.setSystemTime(T0 + TRIAL_MS + 1);
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialSeen")).toBe(true);
    expect(await noticeVisible()).toBe(true);
  });

  it("a dismissal by the same account survives a later refresh", async () => {
    profile("free");
    created(-1000, "a");
    await dispatch({ type: "plan/refresh" });
    await dispatch({ type: "plan/dismissTrialNotice" });
    vi.setSystemTime(T0 + TRIAL_MS + 1);
    await dispatch({ type: "plan/refresh" });
    expect(await getLocal("trialEndNoticeDismissed")).toBe(true);
    expect(await noticeVisible()).toBe(false);
  });
});
