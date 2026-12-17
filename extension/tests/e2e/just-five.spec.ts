import type { Worker } from "@playwright/test";
import { expect, test } from "./fixtures";

async function fireJustFive(serviceWorker: Worker) {
  await serviceWorker.evaluate(async () => {
    await chrome.storage.local.set({ justFiveUntil: Date.now() - 1000 });
    await chrome.alarms.create("just-five", { when: Date.now() + 50 });
  });
}

test.describe("Just 5 min", () => {
  test.beforeEach(async ({ signIn }) => {
    await signIn();
  });

  test("Keep going turns the five minutes into a full block", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const p = await context.newPage();
    await p.setViewportSize({ width: 380, height: 600 });
    await p.goto(`chrome-extension://${extensionId}/popup.html`);
    await p.getByLabel("What are you working on?").fill("Write the intro");
    await p.getByRole("button", { name: "Just 5 min" }).click();
    await expect(p.getByRole("button", { name: "Pause" })).toBeVisible();

    await fireJustFive(serviceWorker);
    await expect(
      p.getByRole("heading", { name: "5 minutes done. Keep going?" }),
    ).toBeVisible();
    await expect(p.getByRole("button", { name: "Keep going" })).toBeFocused();
    await p.getByRole("button", { name: "Keep going" }).click();
    await expect(p.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(
      p.getByRole("heading", { name: "5 minutes done. Keep going?" }),
    ).toHaveCount(0);
  });

  test("Stop here saves the task", async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const p = await context.newPage();
    await p.setViewportSize({ width: 380, height: 600 });
    await p.goto(`chrome-extension://${extensionId}/popup.html`);
    await p.getByLabel("What are you working on?").fill("Write the intro");
    await p.getByRole("button", { name: "Just 5 min" }).click();
    await expect(p.getByRole("button", { name: "Pause" })).toBeVisible();

    await fireJustFive(serviceWorker);
    await p.getByRole("button", { name: "Stop here" }).click();
    await expect(p.getByLabel("What are you working on?")).toBeVisible();
    await p.getByRole("tab", { name: /Tasks/ }).click();
    await expect(p.getByText("Your tasks")).toBeVisible();
    await expect(p.getByText("Write the intro")).toBeVisible();
  });
});
