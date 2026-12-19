import { expect, playerBox, shot, test } from "./fixtures";

const VIEWPORT_WIDTH = 1100;
const VIEWPORT_HEIGHT = 800;
const SCALES = { small: 0.85, medium: 1, large: 1.25 } as const;
const RUNNING_HEIGHT = 44;

for (const [size, scale] of Object.entries(SCALES)) {
  for (const corner of ["bottom-right", "top-left"] as const) {
    test(`player size: ${size} in ${corner} draws and anchors the panel clear of the player`, async ({
      context,
      serviceWorker,
      signIn,
      testPage,
    }) => {
      await signIn();
      await serviceWorker.evaluate(
        (buddy) =>
          chrome.storage.sync.set({
            settings: { buddySize: buddy.size, buddyCorner: buddy.corner },
          }),
        { size, corner },
      );
      const page = await context.newPage();
      await page.setViewportSize({
        width: VIEWPORT_WIDTH,
        height: VIEWPORT_HEIGHT,
      });
      await page.goto(testPage);
      await expect(page.locator("plover-buddy")).toBeAttached({
        timeout: 15_000,
      });
      await page.waitForTimeout(1000);

      const box = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, { corner, scale });
      const bottom = corner === "bottom-right";
      const edge = bottom ? box.top : box.top + box.height;
      const hit = (clientX: number, clientY: number) =>
        page.evaluate(
          ({ px, py }) => document.elementFromPoint(px, py)?.tagName,
          {
            px: clientX,
            py: clientY,
          },
        );
      expect(await hit(box.face.x, box.face.y)).toBe("PLOVER-BUDDY");
      expect(await hit(box.face.x, bottom ? edge - 10 : edge + 10)).not.toBe(
        "PLOVER-BUDDY",
      );
      await shot(page, `size-${size}-${corner}-1`);

      await page.mouse.click(box.face.x, box.face.y);
      const panel = page.locator('iframe[src*="panel.html"]');
      await expect(panel).toBeVisible();
      await page.waitForTimeout(500);
      const frame = await panel.boundingBox();
      expect(frame).not.toBeNull();
      const runningEdge = bottom
        ? VIEWPORT_HEIGHT - 16 - RUNNING_HEIGHT * scale
        : 16 + RUNNING_HEIGHT * scale;
      if (frame) {
        if (bottom) expect(frame.y + frame.height).toBeLessThan(runningEdge);
        else expect(frame.y).toBeGreaterThan(runningEdge);
      }
      await shot(page, `size-${size}-${corner}-2-panel`);
    });
  }
}

test("player size: changing the setting resizes the player live", async ({
  context,
  serviceWorker,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({
    width: VIEWPORT_WIDTH,
    height: VIEWPORT_HEIGHT,
  });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);

  const medium = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  const probe = { x: medium.left - 8, y: medium.top + medium.height / 2 };
  const tag = () =>
    page.evaluate(({ px, py }) => document.elementFromPoint(px, py)?.tagName, {
      px: probe.x,
      py: probe.y,
    });
  expect(await tag()).not.toBe("PLOVER-BUDDY");

  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { buddySize: "large" } }),
  );
  await expect.poll(tag).toBe("PLOVER-BUDDY");
  await shot(page, "size-live-large");
});
