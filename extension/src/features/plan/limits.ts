import type { TimerState } from "@/features/timer/types";

export type Plan = "free" | "paid";

export interface PlanState {
  plan: Plan;
  checkedAt: number;
  trialEndsAt: number | null;
}

export const FREE_LIMITS = {
  insightsDays: 7,
  maxBlockedSites: 3,
  workMinutePresets: [15, 25],
  defaultWorkMinutes: 25,
} as const;

export const PRO_PRICE = { monthly: "$1.99", yearly: "$14.99" } as const;

export const PLAN_REFRESH_MINUTES = 6 * 60;
export const TRIAL_MS = 7 * 24 * 60 * 60_000;
export const PLAN_GRACE_MS = 7 * 24 * 60 * 60_000;

export const FREE_PLAN: PlanState = {
  plan: "free",
  checkedAt: 0,
  trialEndsAt: null,
};

export function isPaid(plan: Plan): boolean {
  return plan === "paid";
}

export const PRO_FEATURE_NOTE = {
  stopwatch: "The stopwatch is part of Plover Pro.",
  presets: "Timer presets are part of Plover Pro.",
} as const;

export const PRO_FEATURES = [
  { name: "Unlimited blocked sites", where: "Blocking", target: "blocking" },
  { name: "Any work-block length", where: "Settings · Focus", target: "focus" },
  {
    name: "Stopwatch",
    where: "the Timer / Stopwatch switch on the Now tab",
    target: null,
  },
  { name: "Timer presets", where: "Settings · Focus", target: "focus" },
  {
    name: "Full Insights history",
    where: "History · Insights",
    target: "history",
  },
] as const;

export function canUseStopwatch(plan: Plan): boolean {
  return isPaid(plan);
}

export function canUsePresets(plan: Plan): boolean {
  return isPaid(plan);
}

export function insightsSince(plan: Plan, nowMs: number): number {
  if (isPaid(plan)) return 0;
  const day = new Date(nowMs);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() - FREE_LIMITS.insightsDays + 1,
  ).getTime();
}

export function maxBlockedSites(plan: Plan): number {
  return isPaid(plan) ? Infinity : FREE_LIMITS.maxBlockedSites;
}

export function canAddBlockedSite(plan: Plan, count: number): boolean {
  return count < maxBlockedSites(plan);
}

export function enforcedBlocklist(plan: Plan, blocklist: string[]): string[] {
  return isPaid(plan)
    ? blocklist
    : blocklist.slice(0, FREE_LIMITS.maxBlockedSites);
}

export function lockedSites(plan: Plan, blocklist: string[]): string[] {
  return isPaid(plan) ? [] : blocklist.slice(FREE_LIMITS.maxBlockedSites);
}

export function isFreeWorkMinutes(minutes: number): boolean {
  return (FREE_LIMITS.workMinutePresets as readonly number[]).includes(minutes);
}

export function maxWorkMinutes(plan: Plan): number {
  return isPaid(plan) ? Infinity : Math.max(...FREE_LIMITS.workMinutePresets);
}

export function clampWorkMinutes(plan: Plan, minutes: number): number {
  if (isPaid(plan) || isFreeWorkMinutes(minutes)) return minutes;
  return FREE_LIMITS.defaultWorkMinutes;
}

export function clampWorkMs(plan: Plan, ms: number): number {
  return Math.min(ms, maxWorkMinutes(plan) * 60_000);
}

export function clampTimerConfig<T extends { workMinutes: number }>(
  plan: Plan,
  config: T,
): T {
  return { ...config, workMinutes: clampWorkMinutes(plan, config.workMinutes) };
}

export function clampEndBy(plan: Plan, endBy: number, nowMs: number): number {
  return nowMs + clampWorkMs(plan, endBy - nowMs);
}

export function clampRunningWork(
  plan: Plan,
  state: TimerState,
  nowMs: number,
): TimerState {
  if (state.phase !== "work" || state.pausedAt !== null) return state;
  const phaseEndsAt = clampEndBy(plan, state.phaseEndsAt, nowMs);
  return phaseEndsAt === state.phaseEndsAt ? state : { ...state, phaseEndsAt };
}

export function isOverLimit(
  plan: Plan,
  usage: { blocklist: string[]; workMinutes: number },
): { blocking: boolean; workMinutes: boolean } {
  return {
    blocking: usage.blocklist.length > maxBlockedSites(plan),
    workMinutes: !isPaid(plan) && !isFreeWorkMinutes(usage.workMinutes),
  };
}

export function parsePlan(raw: unknown): Plan {
  return raw === "paid" ? "paid" : "free";
}

export function isOnTrial(trialEndsAt: number | null, nowMs: number): boolean {
  return trialEndsAt !== null && nowMs < trialEndsAt;
}

export function trialEndedNoticeVisible(
  state: {
    trialSeen: boolean;
    trialEndNoticeDismissed: boolean;
    plan: PlanState;
  },
  nowMs: number,
): boolean {
  const { plan, trialEndsAt } = state.plan;
  return (
    state.trialSeen &&
    !state.trialEndNoticeDismissed &&
    plan === "free" &&
    trialEndsAt !== null &&
    nowMs >= trialEndsAt
  );
}

export function trialEndsFrom(createdAt: unknown): number | null {
  const created = typeof createdAt === "string" ? Date.parse(createdAt) : NaN;
  return Number.isNaN(created) ? null : created + TRIAL_MS;
}

export type PlanFetch =
  | { kind: "signedOut" }
  | { kind: "ok"; plan: Plan; trialEndsAt: number | null; userId?: string }
  | { kind: "failed" };

export function nextPlanState(
  prev: PlanState,
  fetched: PlanFetch,
  nowMs: number,
): PlanState {
  if (fetched.kind === "signedOut") return { ...FREE_PLAN, checkedAt: nowMs };
  if (fetched.kind === "ok")
    return {
      // ponytail: a trial ending between refreshes lasts up to PLAN_REFRESH_MINUTES (6 h) longer.
      plan:
        fetched.plan === "paid" || isOnTrial(fetched.trialEndsAt, nowMs)
          ? "paid"
          : "free",
      checkedAt: nowMs,
      trialEndsAt: fetched.plan === "paid" ? null : fetched.trialEndsAt,
    };
  if (nowMs - prev.checkedAt <= PLAN_GRACE_MS) return prev;
  return { ...FREE_PLAN, checkedAt: prev.checkedAt };
}

export function devPlanOverride(dev: boolean, raw: unknown): Plan | null {
  if (!dev) return null;
  return raw === "paid" || raw === "free" ? raw : null;
}
