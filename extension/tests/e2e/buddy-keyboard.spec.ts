import { expect, playerBox, test } from "./fixtures";
import type { Page } from "@playwright/test";

async function tabToBuddy(page: Page): Promise<void> {
  for (let press = 0; press < 30; press++) {
    await page.keyboard.press("Tab");
    const onHost = await page.evaluate(
      () => document.activeElement?.tagName === "PLOVER-BUDDY",
    );
    if (onHost) return;
  }
  throw new Error("Tab never reached the buddy");
}

test("buddy: Tab reaches it, Enter and Space open, Escape closes", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const panel = page.locator('iframe[src*="panel.html"]');

  await tabToBuddy(page);
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();

  const taskInput = panel
    .contentFrame()
    .getByRole("textbox", { name: "What are you working on?" });
  await taskInput.focus();
  await expect(taskInput).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName))
    .toBe("PLOVER-BUDDY");

  await page.keyboard.press("Space");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test("buddy: a mouse click toggles once and a drag never opens", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const panel = page.locator('iframe[src*="panel.html"]');
  const { x, y } = playerBox(1100, 800).face;

  await page.mouse.click(x, y);
  await expect(panel).toBeVisible();
  await page.waitForTimeout(500);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(100, 100, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(panel).toBeHidden();

  const topLeft = playerBox(1100, 800, { corner: "top-left" }).face;
  await page.mouse.click(topLeft.x, topLeft.y);
  await expect(panel).toBeVisible();
});
