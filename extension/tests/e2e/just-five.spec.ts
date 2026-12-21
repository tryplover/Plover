import type { Page, Worker } from "@playwright/test";
import { expect, test } from "./fixtures";

async function fireJustFive(serviceWorker: Worker) {
  await serviceWorker.evaluate(async () => {
    await chrome.storage.local.set({ justFiveUntil: Date.now() - 1000 });
    await chrome.alarms.create("just-five", { when: Date.now() + 50 });
  });
}

async function startJustFive(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page
    .getByRole("button", { name: "More actions for Write the intro" })
    .click();
  await page.getByRole("button", { name: "Just 5 min" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
}

test.describe("Just 5 min", () => {
  test.beforeEach(async ({ signIn, seed }) => {
    await signIn();
    const now = Date.now();
    await seed({
      tasks: [
        {
          id: "t1",
          title: "Write the intro",
          steps: [],
          createdAt: now - 60_000,
          doneAt: null,
          parked: null,
          lastActiveAt: now - 60_000,
        },
      ],
    });
  });

  test("Keep going turns the five minutes into a full block", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const page = await context.newPage();
    await startJustFive(page, extensionId);

    await fireJustFive(serviceWorker);
    await expect(
      page.getByRole("heading", { name: "5 minutes done. Keep going?" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Keep going" }),
    ).toBeFocused();
    await page.getByRole("button", { name: "Keep going" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "5 minutes done. Keep going?" }),
    ).toHaveCount(0);
  });

  test("Stop here saves the task", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const page = await context.newPage();
    await startJustFive(page, extensionId);

    await fireJustFive(serviceWorker);
    await page.getByRole("button", { name: "Stop here" }).click();
    await expect(
      page.getByRole("button", { name: "Start timer" }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Tasks/ }).click();
    await expect(page.getByText("Your tasks")).toBeVisible();
    await expect(page.getByText("Write the intro")).toBeVisible();
  });
});
