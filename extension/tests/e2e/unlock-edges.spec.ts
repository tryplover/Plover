import type { Worker } from "@playwright/test";
import type { Unlock } from "../../src/shared/types";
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
      await chrome.storage.sync.set({ settings: { blocklist: sites } });
      await chrome.storage.local.set({
        focus: {
          on: true,
          startedAt,
          heldSites: sites,
          unlocksUsed: 0,
          unlock,
        },
      });
    },
    { sites, unlock, startedAt: Date.now() - 5 * MIN },
  );
}

const sums = (kind: "endFocus" | "peek", count: number): Unlock => ({
  goal:
    kind === "peek"
      ? { kind, domain: "news.example.com", minutes: 5 }
      : { kind },
  steps: Array.from({ length: count }, (_, index) => ({
    kind: "sum" as const,
    left: 200 + index,
    right: 300,
  })),
  total: count,
  stepStartedAt: Date.now(),
});

test("a double click on Continue answers one step only", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await focusWith(serviceWorker, ["example.com"], sums("peek", 3));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  await page.getByLabel("200 + 300").fill("500");
  await page.getByRole("button", { name: "Continue" }).dblclick({ delay: 60 });
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("201 + 300")).toBeFocused();
  await expect(page.getByText("Not quite.")).toHaveCount(0);
});

test("ending focus and steps that vanish both keep keyboard focus", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await focusWith(serviceWorker, ["example.com"], sums("endFocus", 1));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  await expect(page.getByLabel("200 + 300")).toBeFocused();
  await focusWith(serviceWorker, ["example.com"], null);
  const blocked = page.getByRole("heading", { name: "Blocked while focus" });
  await expect(blocked).toBeFocused();
  await expect(page.getByRole("status")).toHaveText("The unlock steps ended.");

  await focusWith(serviceWorker, ["example.com"], sums("endFocus", 1));
  await page.getByLabel("200 + 300").fill("500");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Focus is over." }),
  ).toBeFocused();
});

test("the copy step reads the passage to screen readers", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await focusWith(serviceWorker, ["example.com"], {
    ...sums("endFocus", 1),
    steps: [{ kind: "copy", text: "One small step first." }],
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${site}`);
  await expect(
    page.getByLabel("Type the passage here"),
  ).toHaveAccessibleDescription(/One small step first\. Pasting is off/);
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
