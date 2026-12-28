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
import { FOCUS_GRACE_MS, UNLOCK_IDLE_MS } from "@/features/unlock/wait";
import { registerUnlockHandlers } from "@/features/unlock/worker";
import type { Command } from "@/shared/messages";
import { getLocal, setLocal, updateSettings } from "@/shared/storage";
import type { UnlockGoal } from "@/shared/types";
import { dispatch } from "@/worker/controller";
import { enqueue } from "@/worker/queue";
import { makeFocus } from "../../support/factories";

const PEEK: UnlockGoal = { kind: "peek", domain: "a.com", minutes: 5 };
const END: UnlockGoal = { kind: "endFocus" };
const REFUSED = {
  ok: false,
  error: "Finish the wait to turn off focus mode.",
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
const finish = () => dispatch({ type: "unlock/finish" });

function later(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

function finishAfter(ms: number) {
  later(ms);
  return finish();
}

describe("unlock flow", () => {
  it("opens a peek only once 30 seconds have passed", async () => {
    expect(await start(PEEK)).toEqual({ ok: true });
    expect(await finishAfter(29_999)).toEqual({
      ok: false,
      error: "The wait isn't over yet.",
    });
    expect(await getLocal("peeks")).toEqual({});
    expect(blockedDomains()).toEqual(["a.com", "b.com"]);
    expect(await finishAfter(1)).toEqual({
      ok: true,
      data: { unlocked: PEEK },
    });
    expect(Object.keys(await getLocal("peeks"))).toEqual(["a.com"]);
    expect(blockedDomains()).toEqual(["b.com"]);
    expect(await getLocal("focus")).toMatchObject({ on: true, unlock: null });
  });

  it("ends focus only once 60 seconds have passed, for a signed-out user", async () => {
    later(FOCUS_GRACE_MS);
    await start(END);
    expect((await finishAfter(59_999)).ok).toBe(false);
    expect((await getLocal("focus")).on).toBe(true);
    expect(await finishAfter(1)).toEqual({ ok: true, data: { unlocked: END } });
    expect(await getLocal("focus")).toEqual(makeFocus());
    expect(installed).toEqual([]);
  });

  it("ends focus at once in the first minute", async () => {
    expect(await start(END)).toEqual({ ok: true, data: { unlocked: END } });
    expect((await getLocal("focus")).on).toBe(false);
  });

  it("asks for the same wait again on a second peek", async () => {
    await start(PEEK);
    await finishAfter(30_000);
    expect((await finish()).ok).toBe(false);
    await start(PEEK);
    expect((await finishAfter(29_999)).ok).toBe(false);
    expect((await finishAfter(1)).ok).toBe(true);
  });

  it("waits from the beginning when started over", async () => {
    await start(PEEK);
    later(20_000);
    await start(PEEK);
    expect((await finishAfter(20_000)).ok).toBe(false);
  });

  it("drops an abandoned wait", async () => {
    await start(PEEK);
    expect(await finishAfter(30_000 + UNLOCK_IDLE_MS)).toEqual({
      ok: false,
      error: "This wait timed out. Start again.",
    });
    expect((await getLocal("focus")).unlock).toBeNull();
  });

  it("cancels, also when there is nothing to cancel", async () => {
    await start(PEEK);
    expect(await dispatch({ type: "unlock/cancel" })).toEqual({ ok: true });
    expect((await getLocal("focus")).unlock).toBeNull();
    expect(await dispatch({ type: "unlock/cancel" })).toEqual({ ok: true });
    expect((await finishAfter(30_000)).ok).toBe(false);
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

  it("refuses to open a peek on a site no longer blocked", async () => {
    await start(PEEK);
    await updateSettings({ blocklist: ["b.com"] });
    await enqueue(async () => undefined);
    await setLocal({
      focus: { ...(await getLocal("focus")), heldSites: ["b.com"] },
    });
    expect(await finishAfter(30_000)).toEqual({
      ok: false,
      error: "site is not blocked",
    });
    expect((await getLocal("focus")).unlock).toBeNull();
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
    await finishAfter(60_000);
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

  it("does not carry a finished wait over to another goal", async () => {
    later(FOCUS_GRACE_MS);
    await start(PEEK);
    later(30_000);
    await start(END);
    expect((await finishAfter(30_000)).ok).toBe(false);
    expect((await getLocal("focus")).on).toBe(true);
  });

  it("still needs the wait when the system clock is set back", async () => {
    later(FOCUS_GRACE_MS);
    vi.setSystemTime(T0 - 3_600_000);
    expect(await dispatch({ type: "focus/set", on: false })).toEqual(REFUSED);
  });

  it("drops a wait started in the future instead of freezing it", async () => {
    await start(PEEK);
    vi.setSystemTime(T0 - 3_600_000);
    expect((await finish()).ok).toBe(false);
    expect((await getLocal("focus")).unlock).toBeNull();
  });

  it("uses up the wait even when the worker stops while opening it", async () => {
    await start(PEEK);
    updateDynamicRules.mockRejectedValueOnce(new Error("stopped"));
    expect((await finishAfter(30_000)).ok).toBe(false);
    await enqueue(syncBlockingToFocus);
    expect(blockedDomains()).toEqual(["b.com"]);
    expect((await getLocal("focus")).unlock).toBeNull();
  });
});
