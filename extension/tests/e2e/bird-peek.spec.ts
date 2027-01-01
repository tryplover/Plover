import { expect, shot, test } from "./fixtures";

// Where the beak ends in the sandy clips, as a share of their height.
const BEAK_BOTTOM = 0.47;

test("bird: the peeking bird shows its eyes and beak above the timer card", async ({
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
  expect(bird.y + bird.height * 0.14).toBeGreaterThanOrEqual(sheet.y);
  await shot(page, "bird-peek");
});
