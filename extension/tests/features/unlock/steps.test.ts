import { describe, expect, it } from "vitest";
import {
  answerStep,
  FOCUS_GRACE_MS,
  liveUnlock,
  needsUnlock,
  parseUnlockGoal,
  startUnlock,
  UNLOCK_IDLE_MS,
  waitEndsAt,
} from "@/features/unlock/steps";
import type { Unlock, UnlockGoal, UnlockStep } from "@/shared/types";
import { T0 } from "../../support/clock";
import { makeFocus } from "../../support/factories";

const PEEK: UnlockGoal = { kind: "peek", domain: "a.com", minutes: 5 };
const END: UnlockGoal = { kind: "endFocus" };
const random = () => 0.5;

function seeded(): () => number {
  let seed = 1;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const at = (step: UnlockStep, rest: UnlockStep[] = []): Unlock => ({
  goal: PEEK,
  steps: [step, ...rest],
  total: rest.length + 1,
  stepStartedAt: T0,
});

const copyStep: UnlockStep = { kind: "copy", text: "Go back, now. It's fine." };
const sumStep: UnlockStep = { kind: "sum", left: 120, right: 345 };
const waitStep: UnlockStep = { kind: "wait", seconds: 30 };

const firstWait = (unlock: Unlock) => {
  const [step] = unlock.steps;
  return step?.kind === "wait" ? step.seconds : null;
};

describe("startUnlock", () => {
  it.each([
    [PEEK, ["wait", "copy", "sum", "sum", "sum"]],
    [END, ["wait", "copy", "sum", "sum", "sum", "sum", "sum", "copy"]],
  ])("builds the steps of %o", (goal, kinds) => {
    const unlock = startUnlock(goal, 0, T0, random);
    expect(unlock.steps.map((step) => step.kind)).toEqual(kinds);
    expect(unlock.total).toBe(kinds.length);
    expect(unlock.stepStartedAt).toBe(T0);
  });

  it.each([
    [0, 30],
    [1, 60],
    [2, 120],
    [3, 240],
    [4, 300],
    [40, 300],
  ])("makes the wait after %i unlocks %i s", (used, seconds) => {
    expect(firstWait(startUnlock(PEEK, used, T0, random))).toBe(seconds);
  });

  it("never repeats a passage within one unlock", () => {
    const next = seeded();
    for (let round = 0; round < 50; round++) {
      const texts = startUnlock(END, 0, T0, next).steps.flatMap((step) =>
        step.kind === "copy" ? [step.text] : [],
      );
      expect(new Set(texts).size).toBe(2);
    }
  });
});

describe("answerStep", () => {
  it("refuses to skip a wait before it is over", () => {
    const unlock = at(waitStep, [sumStep]);
    expect(answerStep(unlock, "", T0 + 29_999, random).kind).toBe("retry");
    expect(answerStep(unlock, "", T0 + 30_000, random)).toEqual({
      kind: "next",
      unlock: { ...unlock, steps: [sumStep], stepStartedAt: T0 + 30_000 },
    });
  });

  it("forgives case, punctuation and spacing when copying", () => {
    const typed = "  go back now it s   FINE ";
    expect(answerStep(at(copyStep), typed, T0, random).kind).toBe("done");
  });

  it("keeps the step after a wrong copy", () => {
    const unlock = at(copyStep, [sumStep]);
    expect(answerStep(unlock, "go back now", T0, random)).toMatchObject({
      kind: "retry",
      unlock,
    });
  });

  it("swaps a wrong sum for a new one", () => {
    const unlock = at(sumStep, [waitStep]);
    const answer = answerStep(unlock, "1", T0, () => 0);
    expect(answer).toMatchObject({
      kind: "retry",
      unlock: {
        steps: [{ kind: "sum", left: 100, right: 100 }, waitStep],
        stepStartedAt: T0,
      },
    });
  });

  it("accepts a right sum with stray spaces", () => {
    expect(answerStep(at(sumStep), " 465 ", T0, random).kind).toBe("done");
  });
});

describe("liveUnlock", () => {
  it("drops steps left for 10 minutes after the current one could finish", () => {
    const unlock = at(waitStep);
    const focus = makeFocus({ on: true, unlock });
    const deadline = waitEndsAt(unlock) + UNLOCK_IDLE_MS;
    expect(waitEndsAt(unlock)).toBe(T0 + 30_000);
    expect(liveUnlock(focus, deadline - 1)).toBe(unlock);
    expect(liveUnlock(focus, deadline)).toBeNull();
  });

  it("keeps a new step on a page whose clock is a second behind", () => {
    const unlock = at(waitStep);
    const focus = makeFocus({ on: true, unlock });
    expect(liveUnlock(focus, T0 - 1000)).toBe(unlock);
  });

  it("has nothing while focus is off", () => {
    expect(liveUnlock(makeFocus({ unlock: at(sumStep) }), T0)).toBeNull();
  });
});

describe("needsUnlock", () => {
  const held = makeFocus({ on: true, startedAt: T0, heldSites: ["a.com"] });

  it("allows the first minute, then requires the steps", () => {
    expect(needsUnlock(held, T0 + FOCUS_GRACE_MS - 1)).toBe(false);
    expect(needsUnlock(held, T0 + FOCUS_GRACE_MS)).toBe(true);
  });

  it("requires nothing when focus blocks nothing or is off", () => {
    const later = T0 + FOCUS_GRACE_MS;
    expect(needsUnlock({ ...held, heldSites: [] }, later)).toBe(false);
    expect(needsUnlock({ ...held, on: false }, later)).toBe(false);
  });

  it("requires the steps when the start time is unknown", () => {
    expect(needsUnlock({ ...held, startedAt: null }, T0)).toBe(true);
  });
});

describe("parseUnlockGoal", () => {
  it.each([PEEK, END])("reads %o", (goal) => {
    expect(parseUnlockGoal(goal)).toEqual(goal);
  });

  it.each([
    ["nothing", undefined],
    ["an unknown kind", { kind: "other" }],
    ["a missing domain", { kind: "peek", minutes: 5 }],
    ["a fraction", { ...PEEK, minutes: 2.5 }],
    ["zero minutes", { ...PEEK, minutes: 0 }],
    ["over 15 minutes", { ...PEEK, minutes: 16 }],
    ["minutes as text", { ...PEEK, minutes: "5" }],
    ["a non-string domain", { ...PEEK, domain: 42 }],
  ])("rejects %s", (_name, raw) => {
    expect(parseUnlockGoal(raw)).toBeUndefined();
  });
});
