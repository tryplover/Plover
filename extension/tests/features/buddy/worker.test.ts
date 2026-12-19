import { T0 } from "../../support/clock";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NUDGE_VISIBLE_MS,
  registerBuddyHandlers,
  showNudge,
} from "@/features/buddy/worker";
import { dispatch } from "@/worker/controller";
import { DEFAULT_LOCAL, getLocal, setLocal } from "@/shared/storage";

describe("showNudge", () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the text for the visible window from the given time", async () => {
    await showNudge("hello", T0);
    const transient = await getLocal("transient");
    expect(transient.nudgeText).toBe("hello");
    expect(transient.nudgeUntil).toBe(T0 + NUDGE_VISIBLE_MS);
  });

  it("keeps the other transient fields", async () => {
    await setLocal({
      transient: {
        ...DEFAULT_LOCAL.transient,
        checkInPending: true,
        celebrateUntil: T0 + 5,
        extendOffer: false,
        awaitingStart: false,
      },
    });
    await showNudge("hello", T0);
    const transient = await getLocal("transient");
    expect(transient.checkInPending).toBe(true);
    expect(transient.celebrateUntil).toBe(T0 + 5);
  });

  it("defaults the time to now", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
    await showNudge("hello");
    expect((await getLocal("transient")).nudgeUntil).toBe(
      T0 + NUDGE_VISIBLE_MS,
    );
  });
});

describe("buddy/dragHintSeen", () => {
  it("stores the flag, even when signed out", async () => {
    fakeBrowser.reset();
    registerBuddyHandlers();
    expect(await getLocal("dragHintSeen")).toBe(false);
    expect(await dispatch({ type: "buddy/dragHintSeen" })).toEqual({
      ok: true,
    });
    expect(await getLocal("dragHintSeen")).toBe(true);
  });
});
