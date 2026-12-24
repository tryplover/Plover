import { expect, playerBox, test } from "./fixtures";

const REACTION =
  /sandy\/(peek|swoop|sneeze|paper-plane|butterfly|puddle-jump)\.webp/;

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
  const first = (await bird.getAttribute("src")) ?? "";
  await expect(bird).toHaveAttribute("src", /idle\.webp/, { timeout: 8000 });

  await page.mouse.click(face.x, face.y);
  await expect(iframe).toBeHidden();
  // The bird replays only once the browser has drawn a frame with the panel closed.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.mouse.click(face.x, face.y);
  await expect(bird).toHaveAttribute("src", REACTION, { timeout: 1500 });
  expect(await bird.getAttribute("src")).not.toBe(first);
});
