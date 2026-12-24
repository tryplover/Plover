import { stubBrowserApis } from "../../support/platform";
import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/auth/session", async (orig) => ({
  ...(await orig<typeof import("@/features/auth/session")>()),
  isSignedIn: async () => false,
}));
import {
  registerBlockingHandlers,
  setBlocking,
  syncBlockingToFocus,
} from "@/features/blocking/worker";
import { registerFocusHandlers } from "@/features/focus/worker";
import { FOCUS_GRACE_MS, UNLOCK_IDLE_MS } from "@/features/unlock/steps";
import { registerUnlockHandlers } from "@/features/unlock/worker";
import type { Command } from "@/shared/messages";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";
import type { UnlockGoal, UnlockStep } from "@/shared/types";
import { dispatch } from "@/worker/controller";
import { enqueue } from "@/worker/queue";
import { makeFocus } from "../../support/factories";

const PEEK: UnlockGoal = { kind: "peek", domain: "a.com", minutes: 5 };
const END: UnlockGoal = { kind: "endFocus" };
const REFUSED = {
  ok: false,
  error: "Finish the unlock steps to turn off focus mode.",
};

let installed: { id: number; condition: { requestDomains?: string[] } }[] = [];
const updateDynamicRules = vi.fn(
  async (arg: { removeRuleIds: number[]; addRules: typeof installed }) => {
    installed = [
      ...installed.filter((rule) => !arg.removeRuleIds.includes(rule.id)),
      ...arg.addRules,
    ];
  },
);
const blockedDomains = () =>
  installed.flatMap((rule) => rule.condition.requestDomains ?? []);

beforeEach(async () => {
  fakeBrowser.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  installed = [];
  updateDynamicRules.mockClear();
  vi.stubGlobal("browser", fakeBrowser);
  stubBrowserApis({
    declarativeNetRequest: {
      updateDynamicRules,
      getDynamicRules: async () => installed,
    },
    permissions: { getAll: async () => ({ origins: ["<all_urls>"] }) },
  });
  vi.spyOn(fakeBrowser.tabs, "query").mockImplementation(async () => []);
  registerBlockingHandlers();
  registerFocusHandlers();
  registerUnlockHandlers();
  await updateSettings({ blocklist: ["a.com", "b.com"] });
  await focusOn();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function focusOn(): Promise<void> {
  const heldSites = await setBlocking(true);
  await setLocal({
    focus: makeFocus({ on: true, startedAt: T0, heldSites }),
  });
}

const start = (goal: UnlockGoal) => dispatch({ type: "unlock/start", goal });
const answer = (text: string) => dispatch({ type: "unlock/answer", text });

function later(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

async function currentStep(): Promise<UnlockStep> {
  const [step] = (await getLocal("focus")).unlock?.steps ?? [];
  if (!step) throw new Error("no unlock step");
  return step;
}

function rightAnswer(step: UnlockStep): string {
  if (step.kind === "copy") return step.text;
  return step.kind === "sum" ? String(step.left + step.right) : "";
}

async function passStep() {
  const step = await currentStep();
  if (step.kind === "wait") later(step.seconds * 1000);
  return answer(rightAnswer(step));
}

async function finishSteps() {
  let result = await passStep();
  while (result.ok && !("data" in result)) result = await passStep();
  return result;
}

describe("unlock flow", () => {
  it("opens a peek only after every step", async () => {
    expect(await start(PEEK)).toEqual({ ok: true });
    for (let step = 0; step < 4; step++) {
      expect(await passStep()).toEqual({ ok: true });
      expect(await getLocal("peeks")).toEqual({});
    }
    expect(await passStep()).toEqual({ ok: true, data: { unlocked: PEEK } });
    expect(Object.keys(await getLocal("peeks"))).toEqual(["a.com"]);
    expect(blockedDomains()).toEqual(["b.com"]);
    expect(await getLocal("focus")).toMatchObject({
      on: true,
      unlock: null,
      unlocksUsed: 1,
    });
  });

  it("ends focus after every step, for a signed-out user", async () => {
    later(FOCUS_GRACE_MS);
    await start(END);
    expect(await finishSteps()).toEqual({
      ok: true,
      data: { unlocked: END },
    });
    expect(await getLocal("focus")).toEqual(makeFocus());
    expect(installed).toEqual([]);
  });

  it("ends focus at once in the first minute", async () => {
    expect(await start(END)).toEqual({ ok: true, data: { unlocked: END } });
    expect((await getLocal("focus")).on).toBe(false);
  });

  it("keeps the step and reports a wrong or early answer", async () => {
    await start(PEEK);
    expect(await answer("")).toEqual({
      ok: false,
      error: "The wait isn't over yet.",
    });
    await passStep();
    expect((await answer("nope")).ok).toBe(false);
    expect((await currentStep()).kind).toBe("copy");
  });

  it("doubles the wait for a second peek", async () => {
    await start(PEEK);
    await finishSteps();
    await start(PEEK);
    expect(await currentStep()).toEqual({ kind: "wait", seconds: 60 });
  });

  it("replaces the old steps when started over", async () => {
    await start(PEEK);
    await passStep();
    await start(PEEK);
    expect((await currentStep()).kind).toBe("wait");
    expect((await getLocal("focus")).unlock?.steps).toHaveLength(5);
  });

  it("drops abandoned steps", async () => {
    await start(PEEK);
    later(30_000 + UNLOCK_IDLE_MS);
    expect(await answer("")).toEqual({
      ok: false,
      error: "These steps timed out. Start again.",
    });
    expect((await getLocal("focus")).unlock).toBeNull();
  });

  it("cancels, also when there is nothing to cancel", async () => {
    await start(PEEK);
    expect(await dispatch({ type: "unlock/cancel" })).toEqual({ ok: true });
    expect((await getLocal("focus")).unlock).toBeNull();
    expect(await dispatch({ type: "unlock/cancel" })).toEqual({ ok: true });
    expect((await answer("")).ok).toBe(false);
  });

  it.each([
    ["a site that is not blocked", { ...PEEK, domain: "c.com" }],
    ["a goal that does not parse", { ...PEEK, minutes: 60 }],
  ])("refuses %s", async (_name, goal) => {
    expect((await start(goal)).ok).toBe(false);
    expect((await getLocal("focus")).unlock).toBeNull();
  });

  it("refuses to start while focus is off", async () => {
    await start(END);
    expect(await start(PEEK)).toEqual({
      ok: false,
      error: "Focus mode is off.",
    });
  });

  it("refuses the last step of a peek on a site no longer blocked", async () => {
    await start(PEEK);
    for (let step = 0; step < 4; step++) await passStep();
    await updateSettings({ blocklist: ["b.com"] });
    await enqueue(async () => undefined);
    await setLocal({
      focus: { ...(await getLocal("focus")), heldSites: ["b.com"] },
    });
    expect(await passStep()).toEqual({
      ok: false,
      error: "site is not blocked",
    });
    expect(await getLocal("focus")).toMatchObject({
      unlock: null,
      unlocksUsed: 0,
    });
  });
});

describe("the other exits", () => {
  it("lets the switch turn focus off only in the first minute", async () => {
    later(FOCUS_GRACE_MS - 1);
    expect(await dispatch({ type: "focus/set", on: false })).toEqual({
      ok: true,
    });
    vi.setSystemTime(T0);
    await focusOn();
    later(FOCUS_GRACE_MS);
    expect(await dispatch({ type: "focus/set", on: false })).toEqual(REFUSED);
    expect((await getLocal("focus")).on).toBe(true);
    expect(blockedDomains()).toEqual(["a.com", "b.com"]);
  });

  it("keeps blocking a site removed from settings until focus ends", async () => {
    await updateSettings({ blocklist: ["b.com"] });
    await enqueue(async () => undefined);
    expect(blockedDomains()).toEqual(["a.com", "b.com"]);
    later(FOCUS_GRACE_MS);
    await start(END);
    await finishSteps();
    expect(installed).toEqual([]);
    await focusOn();
    expect(blockedDomains()).toEqual(["b.com"]);
  });

  it.each(["no", 1, {}, null])(
    "refuses a malformed switch value: %j",
    async (on) => {
      later(FOCUS_GRACE_MS);
      const malformed: object = { type: "focus/set", on };
      expect((await dispatch(malformed as Command)).ok).toBe(false);
      expect((await getLocal("focus")).on).toBe(true);
      expect(blockedDomains()).toEqual(["a.com", "b.com"]);
    },
  );

  it("gives no fresh first minute when focus is switched on again", async () => {
    later(FOCUS_GRACE_MS);
    await dispatch({ type: "focus/set", on: true });
    expect(await dispatch({ type: "focus/set", on: false })).toEqual(REFUSED);
  });

  it("keeps every site blocked when the whole list is emptied and refilled", async () => {
    await updateSettings({ blocklist: [] });
    await enqueue(async () => undefined);
    await updateSettings({ blocklist: ["c.com"] });
    await enqueue(async () => undefined);
    expect(blockedDomains()).toEqual(["a.com", "b.com", "c.com"]);
    later(FOCUS_GRACE_MS);
    expect(await dispatch({ type: "focus/set", on: false })).toEqual(REFUSED);
  });

  it("does not carry finished steps over to another goal", async () => {
    later(FOCUS_GRACE_MS);
    await start(PEEK);
    for (let step = 0; step < 4; step++) await passStep();
    await start(END);
    expect((await passStep()).ok).toBe(true);
    expect((await getLocal("focus")).on).toBe(true);
    expect((await getLocal("focus")).unlock?.steps).toHaveLength(7);
  });

  it("still needs the steps when the system clock is set back", async () => {
    later(FOCUS_GRACE_MS);
    vi.setSystemTime(T0 - 3_600_000);
    expect(await dispatch({ type: "focus/set", on: false })).toEqual(REFUSED);
  });

  it("drops steps started in the future instead of freezing the wait", async () => {
    await start(PEEK);
    vi.setSystemTime(T0 - 3_600_000);
    expect((await answer("")).ok).toBe(false);
    expect((await getLocal("focus")).unlock).toBeNull();
  });

  it("counts a peek even when the worker stops while opening it", async () => {
    await start(PEEK);
    for (let step = 0; step < 4; step++) await passStep();
    updateDynamicRules.mockRejectedValueOnce(new Error("stopped"));
    expect((await passStep()).ok).toBe(false);
    await enqueue(syncBlockingToFocus);
    expect(blockedDomains()).toEqual(["b.com"]);
    expect(await getLocal("focus")).toMatchObject({
      unlock: null,
      unlocksUsed: 1,
    });
  });
});
