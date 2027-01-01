import http from "node:http";
import type { AddressInfo } from "node:net";
import type { Page, Worker } from "@playwright/test";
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

const WIDTH = 1100;
const HEIGHT = 800;

async function openPanelOn(page: Page, url: string, head = "", dir = "ltr") {
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html dir="${dir}"><head><style>${head}</style></head><body><h1>Page</h1></body></html>`,
    }),
  );
  await page.goto(url);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const { face } = playerBox(WIDTH, HEIGHT);
  await page.mouse.click(face.x, face.y);
  return page.locator('iframe[src*="panel.html"]');
}

test("buddy: a page's own !important styles and right-to-left text change nothing", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const plain = await context.newPage();
  const expected = await (await openPanelOn(plain, testPage)).boundingBox();
  expect(expected?.width).toBe(320);
  const page = await context.newPage();
  const iframe = await openPanelOn(
    page,
    testPage,
    `iframe { display: none !important; width: 100% !important; max-width: 50px !important; opacity: 0 !important; visibility: hidden !important; transform: scale(2) !important; }
     div { opacity: 0.2 !important; display: none !important; position: static !important; filter: blur(4px) !important; }
     div::after { content: ""; display: block; width: 900px; height: 300px; }`,
    "rtl",
  );
  await expect(iframe).toBeVisible();
  await expect.poll(() => iframe.boundingBox()).toEqual(expected);
  await expect(iframe).toHaveCSS("opacity", "1");
  await expect(iframe.locator("..")).toHaveCSS("opacity", "1");
  await shot(page, "buddy-hostile-page");
});

test("buddy: the bird and its panel stay out of a printed page", async ({
  context,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  const iframe = await openPanelOn(page, testPage);
  await expect(iframe).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  await expect(iframe).toBeHidden();
  await expect(page.locator("plover-buddy")).toHaveCSS("display", "none");
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(iframe).toBeVisible();
  await expect(page.locator("plover-buddy")).not.toHaveCSS("display", "none");
});

const announceUpdate = (serviceWorker: Worker) =>
  serviceWorker.evaluate(() => {
    const installed: typeof chrome.runtime.onInstalled & {
      dispatch?(details: chrome.runtime.InstalledDetails): void;
    } = chrome.runtime.onInstalled;
    installed.dispatch?.({ reason: "update", previousVersion: "0.0.1" });
  });

const markOld = (page: Page) =>
  page
    .locator("plover-buddy")
    .evaluate((host) => host.setAttribute("data-old", ""));

test("buddy: an update puts one fresh bird on a page that is already open", async ({
  context,
  serviceWorker,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  const iframe = await openPanelOn(page, testPage);
  await expect(iframe).toBeVisible();
  await markOld(page);
  await announceUpdate(serviceWorker);
  await expect(page.locator("plover-buddy:not([data-old])")).toHaveCount(1);
  await expect(page.locator("plover-buddy[data-old]")).toHaveCount(0);
  await expect(iframe).toHaveCount(0);
  await page.waitForTimeout(1000);
  const { face } = playerBox(WIDTH, HEIGHT);
  await page.mouse.click(face.x, face.y);
  await expect(iframe).toBeVisible();
  await expect(iframe).toHaveCount(1);
});

test("buddy: a bird that lost its extension leaves the page", async ({
  context,
  serviceWorker,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  const iframe = await openPanelOn(page, testPage);
  await expect(iframe).toBeVisible();
  await serviceWorker.evaluate(() => chrome.runtime.reload()).catch(() => null);
  await expect(page.locator("plover-buddy")).toHaveCount(0);
  await expect(iframe).toHaveCount(0);
});

test("buddy: an update while a page is loading leaves one bird", async ({
  context,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const server = http.createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    response.write("<!doctype html><h1>Slow page</h1>");
    setTimeout(() => response.end("<p>Done</p>"), 1500);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const page = await context.newPage();
  const loaded = page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(600);
  await announceUpdate(serviceWorker);
  await loaded;
  await page.waitForTimeout(1500);
  await expect(page.locator("plover-buddy")).toHaveCount(1);
  await announceUpdate(serviceWorker);
  await announceUpdate(serviceWorker);
  await page.waitForTimeout(1500);
  await expect(page.locator("plover-buddy")).toHaveCount(1);
  server.closeAllConnections();
  server.close();
});

test("buddy: the panel frame follows the theme from its first opening", async ({
  context,
  serviceWorker,
  signIn,
  testPage,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { theme: "dark" } }),
  );
  const page = await context.newPage();
  const iframe = await openPanelOn(page, testPage);
  await expect(iframe).toHaveCSS("color-scheme", "dark");
  await shot(page, "buddy-dark-panel");
});

test("buddy: a panel that opens by itself while printing stays off the page", async ({
  context,
  seed,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await context.newPage();
  const iframe = await openPanelOn(page, testPage);
  await page.keyboard.press("Escape");
  await expect(iframe).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await seed({
    transient: {
      checkInPending: true,
      checkInTaskId: null,
      nudgeText: null,
      nudgeUntil: 0,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: false,
    },
  });
  await page.waitForTimeout(700);
  await expect(iframe).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(iframe).toBeVisible();
});
