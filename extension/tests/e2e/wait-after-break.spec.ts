import type { Worker } from "@playwright/test";
import { expect, test } from "./fixtures";

const READY = "Ready for the next block?";

// The seeded break is long so a slow runner can't let it run out before the
// popup renders; the test ends it on demand instead.
async function endBreak(serviceWorker: Worker) {
  await serviceWorker.evaluate(async () => {
    const { timer } = (await chrome.storage.local.get("timer")) as {
      timer: Record<string, unknown>;
    };
    const now = Date.now();
    await chrome.storage.local.set({ timer: { ...timer, phaseEndsAt: now } });
    await chrome.alarms.create("timer-phase", { when: now + 50 });
  });
}

test.describe("after a break", () => {
  test.beforeEach(async ({ signIn, seed, serviceWorker }) => {
    await signIn();
    const now = Date.now();
    await seed({
      timer: {
        phase: "shortBreak",
        phaseEndsAt: now + 60_000,
        blocksCompleted: 1,
        pausedAt: null,
      },
      phaseStartedAt: now - 5 * 60_000,
      cycleId: "c1",
    });
    await serviceWorker.evaluate(
      (when) => chrome.alarms.create("timer-phase", { when }),
      now + 60_000,
    );
  });

  test("waits for Start by default, then counts", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const p = await context.newPage();
    await p.setViewportSize({ width: 380, height: 600 });
    await p.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(p.getByText("Short break", { exact: true })).toBeVisible();

    await endBreak(serviceWorker);
    await expect(p.getByText(READY)).toBeVisible();
    const start = p.getByRole("button", { name: "Start" });
    await expect(start).toBeVisible();
    await expect(p.getByRole("button", { name: /^Skip/ })).toHaveCount(0);
    await expect(p.getByText("25:00")).toBeVisible();
    await p.waitForTimeout(2200);
    await expect(p.getByText("25:00")).toBeVisible();

    await start.click();
    await expect(p.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(p.getByText(READY)).toHaveCount(0);
    await expect(p.getByText("24:5")).toBeVisible({ timeout: 5000 });
  });

  test("starts by itself when the setting is on and the check-in is answered", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    await serviceWorker.evaluate(() =>
      chrome.storage.sync.set({ settings: { autoStartWork: true } }),
    );
    const p = await context.newPage();
    await p.setViewportSize({ width: 380, height: 600 });
    await p.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(p.getByText("Short break", { exact: true })).toBeVisible();
    await endBreak(serviceWorker);
    await expect(
      p.locator(".plover-phase").filter({ hasText: /^Focus$/ }),
    ).toBeVisible();
    await expect(p.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(p.getByText(READY)).toHaveCount(0);
  });
});
