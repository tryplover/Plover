import type { Page, Worker } from "@playwright/test";
import { expect, shot, test } from "./fixtures";

const site = "https://news.example.com/today";

function ruleCount(serviceWorker: Worker) {
  return serviceWorker.evaluate(
    async () => (await chrome.declarativeNetRequest.getDynamicRules()).length,
  );
}

function timerPhase(serviceWorker: Worker) {
  return serviceWorker.evaluate(async () => {
    const { timer } = await chrome.storage.local.get("timer");
    return (timer as { phase?: string } | undefined)?.phase ?? "idle";
  });
}

async function openPopup(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator(".plover-panel > :not(svg)").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test("focus mode blocks listed sites without starting the timer", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { blocklist: ["example.com"] } }),
  );
  await context.route("https://news.example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>News</title><h1>News page</h1>",
    }),
  );
  const tab = await context.newPage();
  await tab.goto(site);

  const popup = await context.newPage();
  await openPopup(popup, extensionId);
  const focusMode = popup.getByRole("switch", { name: "Focus mode" });
  await expect(focusMode).not.toBeChecked();
  await expect(
    popup.getByText("Blocks your sites and keeps me quiet."),
  ).toBeVisible();
  await shot(popup, "focus-1-off");

  await focusMode.click();
  await expect(focusMode).toBeChecked();
  await expect.poll(() => ruleCount(serviceWorker)).toBe(1);
  await expect(tab).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#from=tab&${site}`,
  );
  expect(await timerPhase(serviceWorker)).toBe("idle");
  await expect(
    popup.getByRole("button", { name: "Start timer" }),
  ).toBeVisible();
  await shot(popup, "focus-2-on-idle");

  await popup.getByRole("tab", { name: "Blocking" }).click();
  await expect(popup.getByRole("switch", { name: "Focus mode" })).toBeChecked();
  await shot(popup, "focus-3-blocking-tab");
  await popup.getByRole("switch", { name: "Focus mode" }).click();
  await expect.poll(() => ruleCount(serviceWorker)).toBe(0);
  expect(await timerPhase(serviceWorker)).toBe("idle");
  await tab.goto(site);
  await expect(tab.getByRole("heading", { name: "News page" })).toBeVisible();
});

test("focus mode runs no calendar conflict check", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    calendarConnected: true,
    calendar: {
      fetchedAt: now,
      events: [
        {
          id: "e1",
          title: "Team sync",
          start: now + 15 * 60_000,
          end: now + 45 * 60_000,
          allDay: false,
        },
      ],
    },
  });
  const popup = await context.newPage();
  await openPopup(popup, extensionId);
  const focusMode = popup.getByRole("switch", { name: "Focus mode" });
  await focusMode.click();
  await expect(focusMode).toBeChecked();
  await expect(
    popup.getByRole("alert", { name: "Calendar conflict with Team sync" }),
  ).toHaveCount(0);
  expect(await timerPhase(serviceWorker)).toBe("idle");
});
