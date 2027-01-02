import type { Worker } from "@playwright/test";
import type { Unlock, UnlockGoal } from "../../src/shared/types";
import { expect, shot, test } from "./fixtures";

const MIN = 60_000;
const site = "https://news.example.com/";

async function focusWith(
  serviceWorker: Worker,
  sites: string[],
  unlock: Unlock | null,
) {
  await serviceWorker.evaluate(
    async ({ sites, unlock, startedAt }) => {
      await chrome.storage.local.set({
        focus: {
          on: true,
          startedAt,
          heldSites: sites,
          unlock,
        },
      });
      await chrome.storage.sync.set({ settings: { blocklist: sites } });
    },
    { sites, unlock, startedAt: Date.now() - 5 * MIN },
  );
}

const finishedWait = (goal: UnlockGoal): Unlock => ({
  goal,
  startedAt: Date.now() - MIN,
});

test("a double click on the exit button opens the site once", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await context.route(`${site}**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>News page</h1>" }),
  );
  await focusWith(serviceWorker, ["example.com"], null);
  await expect
    .poll(() =>
      serviceWorker.evaluate(
        async () =>
          (await chrome.declarativeNetRequest.getDynamicRules()).length,
      ),
    )
    .toBe(1);
  await focusWith(
    serviceWorker,
    ["example.com"],
    finishedWait({ kind: "peek", domain: "news.example.com", minutes: 5 }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  await page
    .getByRole("button", { name: "Open for 5 min" })
    .dblclick({ delay: 60 });
  await expect(page).toHaveURL(site);
  await expect(page.getByRole("heading", { name: "News page" })).toBeVisible();
});

test("ending focus and a wait that vanishes both keep keyboard focus", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const endFocus = finishedWait({ kind: "endFocus" });
  await focusWith(serviceWorker, ["example.com"], endFocus);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  const waiting = page.getByRole("heading", { name: "Wait a moment" });
  await expect(waiting).toBeFocused();
  await focusWith(serviceWorker, ["example.com"], null);
  const blocked = page.getByRole("heading", { name: "Blocked while focus" });
  await expect(blocked).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("This wait has ended.");

  await focusWith(serviceWorker, ["example.com"], endFocus);
  await expect(waiting).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Focus is over." }),
  ).toBeFocused();
});

test("a wait replaced from another tab says what it now leads to", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await focusWith(
    serviceWorker,
    ["example.com"],
    finishedWait({ kind: "peek", domain: "news.example.com", minutes: 5 }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  await expect(
    page.getByRole("button", { name: "Open for 5 min" }),
  ).toBeEnabled();
  const other = await context.newPage();
  await other.goto(
    `chrome-extension://${extensionId}/blocked.html#https://example.com/`,
  );
  await other.getByRole("button", { name: "End focus early" }).click();
  await other.getByRole("button", { name: "End focus", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "End focus mode" }),
  ).toBeDisabled();
  await expect(
    page.getByText("You can end focus mode after this"),
  ).toBeVisible();
});

test("removing every site during focus says they stay blocked and keeps focus", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({
      plan: { plan: "free", checkedAt: Date.now(), trialEndsAt: null },
    }),
  );
  await focusWith(serviceWorker, ["a.com", "b.com", "c.com"], null);
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 380, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Blocking" }).click();
  for (const domain of ["a.com", "b.com", "c.com"]) {
    await popup.getByRole("button", { name: `Remove ${domain}` }).click();
    await expect(
      popup.getByText(`Removed ${domain}. Blocked until focus ends.`),
    ).toHaveCount(1);
  }
  await expect(popup.locator(".plover-blocklist")).toBeFocused();
  await shot(popup, "unlock-all-held");
});
