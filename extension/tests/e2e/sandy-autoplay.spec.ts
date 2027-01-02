import type { Page } from "@playwright/test";
import { expect, playerBox, test } from "./fixtures";

const REACTION =
  /sandy\/(peek|swoop|sneeze|paper-plane|butterfly|puddle-jump)\.webp/;

const clipName = (src: string | null) => REACTION.exec(src ?? "")?.[1];

// The bird replays only once the browser has drawn a frame with the panel closed.
const nextFrame = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

test("Sandy plays a different reaction each time the panel opens", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 760).face;
  const iframe = page.locator('iframe[src*="panel.html"]');
  const bird = iframe.contentFrame().locator(".plover-panel-bird img");

  await page.mouse.click(face.x, face.y);
  await expect(bird).toHaveAttribute("src", REACTION, { timeout: 1500 });
  const first = clipName(await bird.getAttribute("src"));
  await expect(bird).toHaveAttribute("src", /idle\.webp/, { timeout: 8000 });

  await page.mouse.click(face.x, face.y);
  await expect(iframe).toBeHidden();
  await nextFrame(page);
  await page.mouse.click(face.x, face.y);
  await expect(bird).toHaveAttribute("src", REACTION, { timeout: 1500 });
  expect(clipName(await bird.getAttribute("src"))).not.toBe(first);
});

test("a reaction moves again the second time it plays", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 760).face;
  const iframe = page.locator('iframe[src*="panel.html"]');
  const bird = iframe.contentFrame().locator(".plover-panel-bird img");
  const toggle = () => page.mouse.click(face.x, face.y);

  await toggle();
  await expect(bird).toHaveAttribute("src", /peek\.webp/, { timeout: 1500 });
  await expect(bird).toHaveAttribute("src", /idle\.webp/, { timeout: 8000 });
  for (const clip of [/swoop\.webp/, /peek\.webp/]) {
    await toggle();
    await expect(iframe).toBeHidden();
    await nextFrame(page);
    await toggle();
    await expect(bird).toHaveAttribute("src", clip, { timeout: 1500 });
  }
  const frames = new Set<string>();
  for (let shots = 0; shots < 6; shots++) {
    frames.add((await bird.screenshot()).toString("base64"));
    await page.waitForTimeout(300);
  }
  expect(frames.size).toBeGreaterThan(2);
});
