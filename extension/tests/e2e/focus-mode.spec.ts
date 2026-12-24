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
  // Within the first minute the switch turns focus off directly.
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

async function focusSinceAWhile(serviceWorker: Worker, sites: string[]) {
  await serviceWorker.evaluate(async (blocklist) => {
    await chrome.storage.local.set({
      focus: {
        on: true,
        startedAt: Date.now() - 5 * 60_000,
        heldSites: blocklist,
        unlocksUsed: 0,
        unlock: null,
      },
    });
    await chrome.storage.sync.set({ settings: { blocklist } });
  }, sites);
  await expect.poll(() => ruleCount(serviceWorker)).toBe(sites.length);
}

function focusIsOn(serviceWorker: Worker) {
  return serviceWorker.evaluate(async () => {
    const { focus } = await chrome.storage.local.get("focus");
    return (focus as { on: boolean }).on;
  });
}

test("after a minute the switch opens the unlock page and stays on", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  await focusSinceAWhile(serviceWorker, ["example.com"]);
  const popup = await context.newPage();
  await openPopup(popup, extensionId);
  const focusMode = popup.getByRole("switch", { name: "Focus mode" });
  const description = popup.getByText("Turning it off takes a few steps.");
  await expect(description).toBeVisible();
  await popup.setViewportSize({ width: 320, height: 600 });
  expect((await description.boundingBox())?.height).toBeLessThan(25);
  await popup.setViewportSize({ width: 380, height: 600 });
  await shot(popup, "focus-4-on-takes-steps");
  await popup.emulateMedia({ colorScheme: "dark" });
  await shot(popup, "focus-4-on-takes-steps-dark");

  const opened = context.waitForEvent("page");
  await focusMode.click();
  const unlockPage = await opened;
  await expect(unlockPage).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#unlock`,
  );
  await expect(
    unlockPage.getByRole("button", { name: "Keep going" }),
  ).toBeVisible();
  await expect(focusMode).toBeChecked();

  const refused = await popup.evaluate(() =>
    chrome.runtime.sendMessage<unknown, { ok: boolean }>({
      type: "focus/set",
      on: false,
    }),
  );
  expect(refused.ok).toBe(false);
  expect(await focusIsOn(serviceWorker)).toBe(true);
  expect(await ruleCount(serviceWorker)).toBe(1);
});

test("a site removed during focus stays blocked until focus ends", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await focusSinceAWhile(serviceWorker, ["example.com", "other.test"]);
  const settings = await context.newPage();
  await settings.goto(
    `chrome-extension://${extensionId}/options.html#blocking`,
  );
  await settings.getByRole("button", { name: "Remove example.com" }).click();
  const row = settings.getByRole("listitem").filter({
    hasText: "Blocked until focus ends",
  });
  await expect(row).toContainText("example.com");
  await expect(row.getByRole("button")).toHaveCount(0);
  expect(await ruleCount(serviceWorker)).toBe(2);
  await shot(settings, "focus-5-held-site");
  await settings.emulateMedia({ colorScheme: "dark" });
  await shot(settings, "focus-5-held-site-dark");

  await settings.getByRole("button", { name: "Remove other.test" }).click();
  await expect(row).toHaveCount(2);

  const popup = await context.newPage();
  await openPopup(popup, extensionId);
  await popup.getByRole("tab", { name: "Blocking" }).click();
  await expect(popup.getByText("Blocked until focus ends")).toHaveCount(2);
  await shot(popup, "focus-6-held-popup");
  expect(await ruleCount(serviceWorker)).toBe(2);
});
