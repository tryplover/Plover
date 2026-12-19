import { expect, playerBox, shot, test } from "./fixtures";

const FACE = playerBox(1100, 800).face;

test("buddy: draws on a page and opens the panel", async ({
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
  await shot(page, "buddy-1-page");
  await page.mouse.click(FACE.x, FACE.y);
  await expect(page.locator('iframe[src*="panel.html"]')).toBeVisible();
  await shot(page, "buddy-2-panel");
});

test("buddy: stays above a page's fixed elements", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.evaluate(() => {
    const cover = document.createElement("div");
    cover.id = "page-widget";
    cover.style.cssText =
      "position:fixed;right:0;bottom:0;width:200px;height:200px;z-index:10;background:#0a7";
    document.body.append(cover);
  });
  await page.waitForTimeout(500);
  const { x, y } = FACE;
  expect(
    await page.evaluate(
      ({ px, py }) => document.elementFromPoint(px, py)?.tagName,
      { px: x, py: y },
    ),
  ).toBe("PLOVER-BUDDY");
  await page.mouse.click(x, y);
  await expect(page.locator('iframe[src*="panel.html"]')).toBeVisible();
  await shot(page, "buddy-3-above-fixed");
});

test("buddy: Escape and a click outside close the panel", async ({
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
  const buddy = FACE;

  await page.mouse.click(buddy.x, buddy.y);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await page.mouse.click(buddy.x, buddy.y);
  await expect(panel).toBeVisible();
  await page.mouse.click(100, 100);
  await expect(panel).toBeHidden();

  await page.mouse.click(buddy.x, buddy.y);
  await expect(panel).toBeVisible();
  await panel.contentFrame().locator("body").click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test("buddy: menu leads with Hide on this site; the drag hint shows once", async ({
  context,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.route("http://plover-test.example.com/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Test page</title><h1>Plover test page</h1>",
    }),
  );
  await page.goto("http://plover-test.example.com/");
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const buddy = FACE;
  const cdp = await context.newCDPSession(page);
  // The shadow root is closed, so read the accessibility tree instead.
  const names = async (role: string, prefix: string) =>
    [
      ...new Set(
        (
          (await cdp.send("Accessibility.getFullAXTree")) as {
            nodes: { role?: { value?: string }; name?: { value?: string } }[];
          }
        ).nodes
          .filter((node) => node.role?.value === role)
          .map((node) => node.name?.value ?? ""),
      ),
    ].filter((name) => name.startsWith(prefix));
  const stored = () =>
    serviceWorker.evaluate(
      async () => (await chrome.storage.local.get("dragHintSeen")).dragHintSeen,
    );

  await page.mouse.click(buddy.x, buddy.y);
  await expect(page.locator('iframe[src*="panel.html"]')).toBeVisible();
  await expect
    .poll(() => names("button", "Hide "))
    .toEqual(["Hide on this site", "Hide everywhere"]);
  await expect
    .poll(() => names("StaticText", "Drag me"))
    .toEqual(["Drag me if I'm in the way"]);
  await expect.poll(stored).toBe(true);
  await shot(page, "buddy-4-menu-hint");

  await page.keyboard.press("Escape");
  await page.mouse.click(buddy.x, buddy.y);
  await expect(page.locator('iframe[src*="panel.html"]')).toBeVisible();
  await expect
    .poll(() => names("button", "Hide "))
    .toEqual(["Hide on this site", "Hide everywhere"]);
  expect(await names("StaticText", "Drag me")).toEqual([]);
});
