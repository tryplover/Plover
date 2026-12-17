import { test, expect } from "./fixtures";

const preview = process.env.WXT_PRO_PREVIEW === "true";

test("standard builds hide preview controls", async ({
  page,
  extensionId,
  signIn,
}) => {
  test.skip(preview);
  await signIn();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByText("Start timer", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("radiogroup", { name: "Timer mode" }),
  ).toHaveCount(0);
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(page.getByLabel("Work block", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Preset name")).toHaveCount(0);
});

test("pause survives reopening the popup and stop saves the selected task", async ({
  page,
  extensionId,
  signIn,
  seed,
  serviceWorker,
}) => {
  test.skip(!preview);
  await signIn();
  await seed({
    tasks: [
      {
        id: "draft",
        title: "Design review",
        steps: [],
        createdAt: Date.now(),
        doneAt: null,
      },
    ],
  });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByText("Stopwatch", { exact: true }).click();
  await page.getByLabel("Stopwatch task").selectOption("draft");
  await button("Start stopwatch").click();
  await expect(button("Pause")).toBeVisible();
  await expect(page.getByRole("timer")).not.toHaveText("00:00:00");
  await button("Pause").click();
  await expect(button("Resume")).toBeVisible();
  await page.reload();
  await button("Resume").click();
  await expect(button("Pause")).toBeVisible();
  await button("Stop & save").click();
  await expect
    .poll(() =>
      serviceWorker.evaluate(
        async () => (await chrome.storage.local.get("sessions")).sessions,
      ),
    )
    .toMatchObject([{ taskId: "draft", mode: "stopwatch" }]);
});

test("restore and remove a saved timer preset", async ({
  page,
  extensionId,
  signIn,
  seed,
}) => {
  test.skip(!preview);
  await signIn();
  await seed({ plan: { plan: "paid", checkedAt: Date.now() } });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const work = page.getByLabel("Work block", { exact: true });
  await expect(work).toHaveValue("25");
  await page.getByLabel("Preset name").fill("Writing");
  await page.getByRole("button", { name: "Save preset" }).click();
  await expect(page.getByLabel("Use Writing")).toBeVisible();
  await page.getByRole("button", { name: "Increase work block" }).click();
  await expect(work).toHaveValue("26");
  await page.getByLabel("Use Writing").click();
  await expect(work).toHaveValue("25");
  await page.getByLabel("Delete Writing").click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByLabel("Use Writing")).toHaveCount(0);
});
