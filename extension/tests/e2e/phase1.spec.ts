import type { Page } from "@playwright/test";
import { test, expect, playerBox } from "./fixtures";

const paid = () => ({ plan: "paid", checkedAt: Date.now() });
const free = () => ({ plan: "free", checkedAt: Date.now() });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

test("Free sees the Pro notes in place of the stopwatch and presets", async ({
  page,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: free() });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(button(page, "Start timer")).toBeVisible();
  await page.getByText("Stopwatch", { exact: true }).click();
  await expect(
    page.getByText("The stopwatch is part of Plover Pro."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Upgrade to Plover Pro/ }),
  ).toBeVisible();
  await expect(button(page, "Start stopwatch")).toHaveCount(0);
  await page.goto(`chrome-extension://${extensionId}/options.html#focus`);
  await expect(
    page.getByText("Timer presets are part of Plover Pro."),
  ).toBeVisible();
  await expect(page.getByLabel("Preset name")).toHaveCount(0);
});

test("pause survives reopening the popup and stop saves the selected task", async ({
  page,
  extensionId,
  signIn,
  seed,
  serviceWorker,
}) => {
  await signIn();
  await seed({
    plan: paid(),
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
  await page.getByText("Stopwatch", { exact: true }).click();
  await page.getByLabel("Stopwatch task").selectOption("draft");
  await button(page, "Start stopwatch").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.getByRole("timer")).not.toHaveText("00:00:00");
  await button(page, "Pause").click();
  await expect(button(page, "Resume")).toBeVisible();
  await page.reload();
  await button(page, "Resume").click();
  await expect(button(page, "Pause")).toBeVisible();
  await button(page, "Stop & save").click();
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
  await signIn();
  await seed({ plan: paid() });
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

test("the idle in-page panel shows Sandy above the Timer / Stopwatch switch", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ plan: paid() });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 900).face;
  await page.mouse.click(face.x, face.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  const frame = iframe.contentFrame();
  const bird = frame.locator(".plover-panel-bird img");
  const modes = frame.getByRole("radiogroup", { name: "Timer mode" });
  for (const mode of ["Timer", "Stopwatch"]) {
    await frame.getByText(mode, { exact: true }).click();
    await expect(bird).toBeInViewport({ ratio: 1 });
    await expect(modes).toBeInViewport({ ratio: 1 });
    const [birdBox, modesBox] = await Promise.all([
      bird.boundingBox(),
      modes.boundingBox(),
    ]);
    if (!birdBox || !modesBox) throw new Error("panel not rendered");
    expect(modesBox.y).toBeGreaterThanOrEqual(birdBox.y + birdBox.height - 1);
  }
  await expect(
    frame.getByRole("button", { name: "Start stopwatch" }),
  ).toBeInViewport({ ratio: 1 });
  const scrolls = await frame
    .locator("html")
    .evaluate((root) => root.scrollHeight > root.clientHeight);
  expect(scrolls).toBe(false);
});
