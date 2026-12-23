import { expect, shot, test } from "./fixtures";

test("bird: falls back to a still image without WebGL", async ({
  context,
  extensionId,
  signIn,
}) => {
  await context.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  const buddy = page.locator(".plover-buddy");
  await expect(buddy.locator("img")).toBeVisible();
  await expect(buddy.locator("img")).toHaveAttribute(
    "src",
    /\/bird-still\.png$/,
  );
  await expect(page.locator(".plover-buddy canvas")).toHaveCount(0);
});

// Where the beak ends in bird-still.png, as a share of the image height.
const BEAK_BOTTOM = 0.5;

test("bird: the still image shows its eyes and beak above the timer card", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    timer: {
      phase: "work",
      phaseEndsAt: now + 25 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now,
    cycleId: "c1",
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const still = page.locator(".plover-peek img");
  await expect(still).toBeVisible();
  const [bird, card, sheet] = await Promise.all([
    still.boundingBox(),
    page.locator(".plover-timer").boundingBox(),
    page.locator(".plover-sheet").boundingBox(),
  ]);
  if (!bird || !card || !sheet) throw new Error("no timer card");
  expect(bird.y + bird.height * BEAK_BOTTOM).toBeLessThanOrEqual(card.y);
  expect(bird.y + bird.height * 0.28).toBeGreaterThanOrEqual(sheet.y);
  await shot(page, "bird-fallback-peek");
});
