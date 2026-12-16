import type { TimerState } from "@/features/timer/types";

export type Plan = "free" | "paid";

export interface PlanState {
  plan: Plan;
  checkedAt: number;
}

export const FREE_LIMITS = {
  insightsDays: 7,
  maxBlockedSites: 3,
  workMinutePresets: [15, 25],
  defaultWorkMinutes: 25,
} as const;

export const PRO_PRICE = { monthly: "$1.99", yearly: "$14.99" } as const;

export const PLAN_REFRESH_MINUTES = 6 * 60;
export const PLAN_GRACE_MS = 7 * 24 * 60 * 60_000;

export const FREE_PLAN: PlanState = { plan: "free", checkedAt: 0 };

export function isPaid(plan: Plan): boolean {
  return plan === "paid";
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

export type PlanFetch =
  { kind: "signedOut" } | { kind: "ok"; plan: Plan } | { kind: "failed" };

export function nextPlanState(
  prev: PlanState,
  fetched: PlanFetch,
  nowMs: number,
): PlanState {
  if (fetched.kind === "signedOut") return { plan: "free", checkedAt: nowMs };
  if (fetched.kind === "ok") return { plan: fetched.plan, checkedAt: nowMs };
  if (nowMs - prev.checkedAt <= PLAN_GRACE_MS) return prev;
  return { plan: "free", checkedAt: prev.checkedAt };
}

export function devPlanOverride(dev: boolean, raw: unknown): Plan | null {
  if (!dev) return null;
  return raw === "paid" || raw === "free" ? raw : null;
}
