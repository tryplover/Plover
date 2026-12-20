import { describe, expect, it } from "vitest";
import {
  FREE_LIMITS,
  PLAN_GRACE_MS,
  canAddBlockedSite,
  canUsePresets,
  canUseStopwatch,
  clampEndBy,
  clampRunningWork,
  clampTimerConfig,
  clampWorkMinutes,
  isFreeWorkMinutes,
  clampWorkMs,
  devPlanOverride,
  enforcedBlocklist,
  isOverLimit,
  isPaid,
  insightsSince,
  lockedSites,
  maxBlockedSites,
  maxWorkMinutes,
  isOnTrial,
  trialEndedNoticeVisible,
  nextPlanState,
  trialEndsFrom,
  TRIAL_MS,
  parsePlan,
} from "@/features/plan/limits";

const MIN = 60_000;
const SITES = ["a.com", "b.com", "c.com", "d.com", "e.com"];

describe("free limits", () => {
  it("include site, timer and insights limits", () => {
    expect(FREE_LIMITS).toEqual({
      insightsDays: 7,
      maxBlockedSites: 3,
      workMinutePresets: [15, 25],
      defaultWorkMinutes: 25,
    });
  });

  it("isPaid", () => {
    expect(isPaid("paid")).toBe(true);
    expect(isPaid("free")).toBe(false);
  });

  it("keep the stopwatch and timer presets for Pro", () => {
    expect(canUseStopwatch("paid")).toBe(true);
    expect(canUseStopwatch("free")).toBe(false);
    expect(canUsePresets("paid")).toBe(true);
    expect(canUsePresets("free")).toBe(false);
  });
});

describe("blocked sites", () => {
  it("free allows adding until 3, paid always", () => {
    expect(maxBlockedSites("free")).toBe(3);
    expect(canAddBlockedSite("free", 0)).toBe(true);
    expect(canAddBlockedSite("free", 2)).toBe(true);
    expect(canAddBlockedSite("free", 3)).toBe(false);
    expect(canAddBlockedSite("free", 7)).toBe(false);
    expect(maxBlockedSites("paid")).toBe(Infinity);
    expect(canAddBlockedSite("paid", 500)).toBe(true);
  });

  it("free enforces the first 3 in list order and locks the rest", () => {
    expect(enforcedBlocklist("free", SITES)).toEqual([
      "a.com",
      "b.com",
      "c.com",
    ]);
    expect(lockedSites("free", SITES)).toEqual(["d.com", "e.com"]);
    expect(enforcedBlocklist("free", ["a.com"])).toEqual(["a.com"]);
    expect(lockedSites("free", ["a.com"])).toEqual([]);
  });

  it("paid enforces everything", () => {
    expect(enforcedBlocklist("paid", SITES)).toEqual(SITES);
    expect(lockedSites("paid", SITES)).toEqual([]);
  });
});

describe("work minutes", () => {
  it("free caps at 15, paid is uncapped", () => {
    expect(maxWorkMinutes("free")).toBe(25);
    expect(maxWorkMinutes("paid")).toBe(Infinity);
    expect(clampWorkMinutes("free", 15)).toBe(15);
    expect(clampWorkMinutes("free", 25)).toBe(25);
    expect(clampWorkMinutes("free", 10)).toBe(25);
    expect(clampWorkMinutes("free", 50)).toBe(25);
    expect(clampWorkMinutes("paid", 50)).toBe(50);
    expect(isFreeWorkMinutes(25)).toBe(true);
    expect(isFreeWorkMinutes(20)).toBe(false);
  });

  it("caps milliseconds at the longest free preset", () => {
    expect(clampWorkMs("free", 40 * MIN)).toBe(25 * MIN);
    expect(clampWorkMs("free", 25 * MIN)).toBe(25 * MIN);
    expect(clampWorkMs("free", 7 * MIN)).toBe(7 * MIN);
    expect(clampWorkMs("paid", 90 * MIN)).toBe(90 * MIN);
  });
});

describe("isOverLimit", () => {
  it("flags each limit separately", () => {
    expect(isOverLimit("free", { blocklist: SITES, workMinutes: 20 })).toEqual({
      blocking: true,
      workMinutes: true,
    });
    expect(
      isOverLimit("free", { blocklist: SITES.slice(0, 3), workMinutes: 15 }),
    ).toEqual({ blocking: false, workMinutes: false });
    expect(isOverLimit("paid", { blocklist: SITES, workMinutes: 90 })).toEqual({
      blocking: false,
      workMinutes: false,
    });
  });
});

describe("parsePlan", () => {
  it("only 'paid' is paid", () => {
    expect(parsePlan("paid")).toBe("paid");
    expect(parsePlan("free")).toBe("free");
    expect(parsePlan(undefined)).toBe("free");
    expect(parsePlan("PAID")).toBe("free");
    expect(parsePlan(1)).toBe("free");
  });
});

describe("nextPlanState", () => {
  const START = 1_700_000_000_000;
  const paid = { plan: "paid" as const, checkedAt: START, trialEndsAt: null };
  const free = { plan: "free" as const, checkedAt: 0, trialEndsAt: null };

  it("signed out is free at once", () => {
    expect(nextPlanState(paid, { kind: "signedOut" }, START + 1)).toEqual({
      plan: "free",
      checkedAt: START + 1,
      trialEndsAt: null,
    });
  });

  it("a successful read replaces the plan and stamps checkedAt", () => {
    expect(
      nextPlanState(
        paid,
        { kind: "ok", plan: "free", trialEndsAt: null },
        START + 5,
      ),
    ).toEqual({ plan: "free", checkedAt: START + 5, trialEndsAt: null });
    expect(
      nextPlanState(
        free,
        { kind: "ok", plan: "paid", trialEndsAt: null },
        START,
      ),
    ).toEqual({ plan: "paid", checkedAt: START, trialEndsAt: null });
  });

  it("a paid profile stores no trial end", () => {
    expect(
      nextPlanState(
        free,
        { kind: "ok", plan: "paid", trialEndsAt: START + 1 },
        START,
      ),
    ).toEqual({ plan: "paid", checkedAt: START, trialEndsAt: null });
  });

  it("a free profile is paid while the trial runs and free after", () => {
    const fetched = { kind: "ok" as const, plan: "free" as const };
    expect(
      nextPlanState(free, { ...fetched, trialEndsAt: START + 1 }, START),
    ).toEqual({
      plan: "paid",
      checkedAt: START,
      trialEndsAt: START + 1,
    });
    expect(
      nextPlanState(free, { ...fetched, trialEndsAt: START }, START),
    ).toEqual({
      plan: "free",
      checkedAt: START,
      trialEndsAt: START,
    });
  });

  it("a failed read keeps the last plan within the grace period", () => {
    expect(nextPlanState(paid, { kind: "failed" }, START + PLAN_GRACE_MS)).toBe(
      paid,
    );
  });

  it("a failed read after the grace period falls back to free", () => {
    expect(
      nextPlanState(paid, { kind: "failed" }, START + PLAN_GRACE_MS + 1),
    ).toEqual({ plan: "free", checkedAt: START, trialEndsAt: null });
  });
});

describe("trial", () => {
  it("ends TRIAL_MS after sign-up", () => {
    const created = "2026-12-01T00:00:00.000Z";
    expect(trialEndsFrom(created)).toBe(Date.parse(created) + TRIAL_MS);
    expect(trialEndsFrom(undefined)).toBeNull();
    expect(trialEndsFrom("nope")).toBeNull();
  });

  it("is on only before the end", () => {
    expect(isOnTrial(10, 9)).toBe(true);
    expect(isOnTrial(10, 10)).toBe(false);
    expect(isOnTrial(null, 0)).toBe(false);
  });
});

describe("devPlanOverride", () => {
  it("only applies in dev builds with a valid value", () => {
    expect(devPlanOverride(true, "paid")).toBe("paid");
    expect(devPlanOverride(true, "free")).toBe("free");
    expect(devPlanOverride(true, "pro")).toBeNull();
    expect(devPlanOverride(true, undefined)).toBeNull();
    expect(devPlanOverride(false, "paid")).toBeNull();
  });
});

describe("timer clamps", () => {
  const START = 1_700_000_000_000;
  const config = {
    workMinutes: 40,
    shortBreakMinutes: 5,
    longBreakMinutes: 20,
    blocksPerLongBreak: 4,
  };

  it("clampTimerConfig turns a custom work length into 25 on free", () => {
    expect(clampTimerConfig("free", config)).toEqual({
      ...config,
      workMinutes: 25,
    });
    expect(clampTimerConfig("paid", config)).toEqual(config);
    expect(clampTimerConfig("free", { ...config, workMinutes: 10 })).toEqual({
      ...config,
      workMinutes: 25,
    });
    expect(clampTimerConfig("free", { ...config, workMinutes: 15 })).toEqual({
      ...config,
      workMinutes: 15,
    });
  });

  it("clampEndBy keeps an end within 25 minutes on free", () => {
    expect(clampEndBy("free", START + 40 * MIN, START)).toBe(START + 25 * MIN);
    expect(clampEndBy("free", START + 9 * MIN, START)).toBe(START + 9 * MIN);
    expect(clampEndBy("paid", START + 40 * MIN, START)).toBe(START + 40 * MIN);
  });

  it("clampRunningWork shortens a running work block only", () => {
    const work = {
      phase: "work" as const,
      phaseEndsAt: START + 30 * MIN,
      blocksCompleted: 1,
      pausedAt: null,
    };
    expect(clampRunningWork("free", work, START)).toEqual({
      ...work,
      phaseEndsAt: START + 25 * MIN,
    });
    expect(clampRunningWork("paid", work, START)).toBe(work);
    const short = { ...work, phaseEndsAt: START + 3 * MIN };
    expect(clampRunningWork("free", short, START)).toBe(short);
    const paused = { ...work, pausedAt: START };
    expect(clampRunningWork("free", paused, START)).toBe(paused);
    const brk = { ...work, phase: "longBreak" as const };
    expect(clampRunningWork("free", brk, START)).toBe(brk);
  });
});

it("starts Free at local midnight six dates ago even when clocks change", () => {
  for (const month of [2, 10]) {
    const now = new Date(2026, month, month === 2 ? 10 : 3, 16);
    expect(insightsSince("free", now.getTime())).toBe(
      new Date(2026, month, now.getDate() - 6).getTime(),
    );
    expect(insightsSince("paid", now.getTime())).toBe(0);
  }
});

describe("trialEndedNoticeVisible", () => {
  const END = 1_000_000;
  const base = {
    trialSeen: true,
    trialEndNoticeDismissed: false,
    plan: { plan: "free" as const, checkedAt: 1, trialEndsAt: END },
  };

  it("shows once the trial has ended for a user who had one", () => {
    expect(trialEndedNoticeVisible(base, END)).toBe(true);
  });

  it("hides while the trial runs", () => {
    expect(trialEndedNoticeVisible(base, END - 1)).toBe(false);
  });

  it("hides for accounts that never had a trial", () => {
    expect(trialEndedNoticeVisible({ ...base, trialSeen: false }, END)).toBe(
      false,
    );
  });

  it("hides after dismiss, on Pro and without an end date", () => {
    expect(
      trialEndedNoticeVisible({ ...base, trialEndNoticeDismissed: true }, END),
    ).toBe(false);
    expect(
      trialEndedNoticeVisible(
        { ...base, plan: { ...base.plan, plan: "paid" } },
        END,
      ),
    ).toBe(false);
    expect(
      trialEndedNoticeVisible(
        { ...base, plan: { ...base.plan, trialEndsAt: null } },
        END,
      ),
    ).toBe(false);
  });
});
