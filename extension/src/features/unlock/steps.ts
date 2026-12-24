import { PASSAGES } from "@/features/unlock/passages";
import { isPeekMinutes } from "@/features/blocking/peeks";
import { isRecord } from "@/shared/parse";
import type {
  FocusState,
  Unlock,
  UnlockGoal,
  UnlockStep,
} from "@/shared/types";

export const FOCUS_GRACE_MS = 60_000;
export const UNLOCK_IDLE_MS = 10 * 60_000;
// A page redraws its clock once a second, so it can run behind the worker.
const CLOCK_LAG_MS = 60_000;
const MAX_WAIT_SECONDS = 300;

export type Random = () => number;

const STEP_PLAN = {
  peek: { waitSeconds: 30, kinds: ["wait", "copy", "sum", "sum", "sum"] },
  endFocus: {
    waitSeconds: 60,
    kinds: ["wait", "copy", "sum", "sum", "sum", "sum", "sum", "copy"],
  },
} as const satisfies Record<
  UnlockGoal["kind"],
  { waitSeconds: number; kinds: readonly UnlockStep["kind"][] }
>;

export function needsUnlock(focus: FocusState, nowMs: number): boolean {
  if (!focus.on || focus.heldSites.length === 0) return false;
  if (focus.startedAt === null) return true;
  const focusedMs = nowMs - focus.startedAt;
  return focusedMs < 0 || focusedMs >= FOCUS_GRACE_MS;
}

export function startUnlock(
  goal: UnlockGoal,
  unlocksUsed: number,
  nowMs: number,
  random: Random,
): Unlock {
  const steps = buildSteps(goal, unlocksUsed, random);
  return { goal, steps, total: steps.length, stepStartedAt: nowMs };
}

function buildSteps(
  goal: UnlockGoal,
  unlocksUsed: number,
  random: Random,
): UnlockStep[] {
  const { waitSeconds, kinds } = STEP_PLAN[goal.kind];
  const passages = shuffled(PASSAGES, random);
  return kinds.map((kind) => {
    switch (kind) {
      case "wait":
        return {
          kind,
          seconds: Math.min(MAX_WAIT_SECONDS, waitSeconds * 2 ** unlocksUsed),
        };
      case "copy":
        return { kind, text: passages.shift() ?? PASSAGES[0] };
      case "sum":
        return newSum(random);
    }
  });
}

function shuffled<T>(items: readonly T[], random: Random): T[] {
  return items
    .map((item) => ({ item, rank: random() }))
    .sort((first, second) => first.rank - second.rank)
    .map(({ item }) => item);
}

function newSum(random: Random): UnlockStep {
  const threeDigits = () => 100 + Math.floor(random() * 900);
  return { kind: "sum", left: threeDigits(), right: threeDigits() };
}

export function waitEndsAt(unlock: Unlock): number {
  const [current] = unlock.steps;
  const waitMs = current?.kind === "wait" ? current.seconds * 1000 : 0;
  return unlock.stepStartedAt + waitMs;
}

export function liveUnlock(focus: FocusState, nowMs: number): Unlock | null {
  const { unlock } = focus;
  if (!focus.on || !unlock) return null;
  const isClockSetBack = nowMs < unlock.stepStartedAt - CLOCK_LAG_MS;
  const isAbandoned = nowMs >= waitEndsAt(unlock) + UNLOCK_IDLE_MS;
  return isClockSetBack || isAbandoned ? null : unlock;
}

export type AnswerResult =
  | { kind: "next"; unlock: Unlock }
  | { kind: "retry"; unlock: Unlock; error: string }
  | { kind: "done" };

export function answerStep(
  unlock: Unlock,
  text: string,
  nowMs: number,
  random: Random,
): AnswerResult {
  const [current, ...rest] = unlock.steps;
  if (!current) return { kind: "done" };
  switch (current.kind) {
    case "wait":
      if (nowMs < waitEndsAt(unlock))
        return { kind: "retry", unlock, error: "The wait isn't over yet." };
      break;
    case "copy":
      if (wordsOf(text) !== wordsOf(current.text))
        return {
          kind: "retry",
          unlock,
          error: "That doesn't match yet. Check it word by word.",
        };
      break;
    case "sum":
      if (text.trim() !== String(current.left + current.right))
        return {
          kind: "retry",
          unlock: { ...unlock, steps: [newSum(random), ...rest] },
          error: "Not quite. Here's a new one.",
        };
      break;
  }
  if (rest.length === 0) return { kind: "done" };
  return {
    kind: "next",
    unlock: { ...unlock, steps: rest, stepStartedAt: nowMs },
  };
}

function wordsOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function parseUnlockGoal(raw: unknown): UnlockGoal | undefined {
  if (!isRecord(raw)) return undefined;
  if (raw.kind === "endFocus") return { kind: "endFocus" };
  if (
    raw.kind === "peek" &&
    typeof raw.domain === "string" &&
    isPeekMinutes(raw.minutes)
  )
    return { kind: "peek", domain: raw.domain, minutes: raw.minutes };
  return undefined;
}
