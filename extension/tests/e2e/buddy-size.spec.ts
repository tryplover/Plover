import { expect, playerBox, shot, test } from "./fixtures";

const W = 1100;
const H = 800;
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
        (s) =>
          chrome.storage.sync.set({
            settings: { buddySize: s.size, buddyCorner: s.corner },
          }),
        { size, corner },
      );
      const p = await context.newPage();
      await p.setViewportSize({ width: W, height: H });
      await p.goto(testPage);
      await expect(p.locator("plover-buddy")).toBeAttached({
        timeout: 15_000,
      });
      await p.waitForTimeout(1000);

      const box = playerBox(W, H, { corner, scale });
      const bottom = corner === "bottom-right";
      const edge = bottom ? box.top : box.top + box.height;
      const hit = (x: number, y: number) =>
        p.evaluate(({ px, py }) => document.elementFromPoint(px, py)?.tagName, {
          px: x,
          py: y,
        });
      expect(await hit(box.face.x, box.face.y)).toBe("PLOVER-BUDDY");
      expect(await hit(box.face.x, bottom ? edge - 10 : edge + 10)).not.toBe(
        "PLOVER-BUDDY",
      );
      await shot(p, `size-${size}-${corner}-1`);

      await p.mouse.click(box.face.x, box.face.y);
      const panel = p.locator('iframe[src*="panel.html"]');
      await expect(panel).toBeVisible();
      await p.waitForTimeout(500);
      const frame = await panel.boundingBox();
      expect(frame).not.toBeNull();
      const runningEdge = bottom
        ? H - 16 - RUNNING_HEIGHT * scale
        : 16 + RUNNING_HEIGHT * scale;
      if (frame) {
        if (bottom) expect(frame.y + frame.height).toBeLessThan(runningEdge);
        else expect(frame.y).toBeGreaterThan(runningEdge);
      }
      await shot(p, `size-${size}-${corner}-2-panel`);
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
  const p = await context.newPage();
  await p.setViewportSize({ width: W, height: H });
  await p.goto(testPage);
  await expect(p.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await p.waitForTimeout(1000);

  const medium = playerBox(W, H);
  const probe = { x: medium.left - 8, y: medium.top + medium.height / 2 };
  const tag = () =>
    p.evaluate(({ px, py }) => document.elementFromPoint(px, py)?.tagName, {
      px: probe.x,
      py: probe.y,
    });
  expect(await tag()).not.toBe("PLOVER-BUDDY");

  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { buddySize: "large" } }),
  );
  await expect.poll(tag).toBe("PLOVER-BUDDY");
  await shot(p, "size-live-large");
});
