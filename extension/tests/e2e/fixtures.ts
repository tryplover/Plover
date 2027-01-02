import { test as base, chromium, expect } from "@playwright/test";
import type { BrowserContext, Page, Worker } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const BUILD_DIR = path.resolve(process.cwd(), ".output/chrome-mv3");
const SCREENS_DIR = path.resolve(process.cwd(), "tests/e2e/.screens");

function prepareExtensionCopy(): string {
  if (!fs.existsSync(path.join(BUILD_DIR, "manifest.json"))) {
    throw new Error(
      `Missing ${BUILD_DIR}: run pnpm build first, then pnpm e2e.`,
    );
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "plover-e2e-"));
  fs.cpSync(BUILD_DIR, dir, { recursive: true });
  const manifestPath = path.join(dir, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.host_permissions = ["<all_urls>"];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  return dir;
}

export async function shot(
  page: Page,
  name: string,
  clip?: { x: number; y: number; width: number; height: number },
): Promise<void> {
  fs.mkdirSync(SCREENS_DIR, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SCREENS_DIR, `${name}.png`), clip });
}

const PLAYER = {
  idle: { width: 100, height: 34, face: 17, start: 68 },
  running: { width: 204, height: 44, face: 22, pause: 138, expand: 182 },
  stopwatch: { width: 164, height: 44, face: 22, expand: 142 },
} as const;

export function playerBox(
  viewportWidth: number,
  viewportHeight: number,
  {
    corner = "bottom-right",
    mode = "idle",
    scale = 1,
  }: {
    corner?: "bottom-right" | "top-left";
    mode?: keyof typeof PLAYER;
    scale?: number;
  } = {},
) {
  const geometry = PLAYER[mode];
  const width = geometry.width * scale;
  const height = geometry.height * scale;
  const left = corner === "bottom-right" ? viewportWidth - 16 - width : 16;
  const top = corner === "bottom-right" ? viewportHeight - 16 - height : 16;
  const at = (offset: number) => ({
    x: left + offset * scale,
    y: top + height / 2,
  });
  return {
    left,
    top,
    width,
    height,
    face: at(geometry.face),
    start: at("start" in geometry ? geometry.start : geometry.face),
    pause: at("pause" in geometry ? geometry.pause : geometry.face),
    expand: at("expand" in geometry ? geometry.expand : geometry.face),
  };
}

interface Fixtures {
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
  signIn: () => Promise<void>;
  seed: (data: Record<string, unknown>) => Promise<void>;
  testPage: string;
}

interface WorkerFixtures {
  extensionDir: string;
}

export const test = base.extend<Fixtures, WorkerFixtures>({
  extensionDir: [
    // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure their first argument
    async ({}, use) => {
      const dir = prepareExtensionCopy();
      await use(dir);
      fs.rmSync(dir, { recursive: true, force: true });
    },
    { scope: "worker" },
  ],
  context: async ({ extensionDir }, use) => {
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      acceptDownloads: true,
      viewport: { width: 1100, height: 800 },
      // CI has no GPU: an animated WebGL bird on every page starves the CPU and actions time out.
      reducedMotion: "reduce",
      ...(process.env.PW_CHROMIUM_PATH && {
        executablePath: process.env.PW_CHROMIUM_PATH,
      }),
      args: [
        `--disable-extensions-except=${extensionDir}`,
        `--load-extension=${extensionDir}`,
        // Software WebGL compiles the bird shader on the page's main thread for seconds, which
        // starves the panel render; with no GPU the bird falls back to its still image.
        "--disable-gpu",
        "--disable-software-rasterizer",
      ],
    });
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ context }, use) => {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent("serviceworker");
    await sw.evaluate(() => chrome.storage.local.get(null));
    // The worker registers the buddy script after it starts; a page opened
    // before that never gets the buddy.
    await expect
      .poll(
        () =>
          sw.evaluate(
            async () =>
              (
                await chrome.scripting.getRegisteredContentScripts({
                  ids: ["plover-buddy"],
                })
              ).length,
          ),
        { timeout: 10_000 },
      )
      .toBe(1);
    // Its first plan check then saves the signed-out plan, which would overwrite a seeded one.
    await expect
      .poll(
        () =>
          sw.evaluate(async () => {
            const { plan } = await chrome.storage.local.get<{
              plan?: { checkedAt: number };
            }>("plan");
            return plan?.checkedAt ?? 0;
          }),
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);
    await use(sw);
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
  signIn: async ({ serviceWorker }, use) => {
    await use(async () => {
      await serviceWorker.evaluate(() =>
        chrome.storage.local.set({
          needsSignIn: false,
          "sb-e2e-auth-token": '{"access_token":"x"}',
        }),
      );
    });
  },
  seed: async ({ serviceWorker }, use) => {
    await use(async (data) => {
      await serviceWorker.evaluate(
        (items) => chrome.storage.local.set(items),
        data,
      );
    });
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure their first argument
  testPage: async ({}, use) => {
    const server = http.createServer((_req, response) => {
      response.setHeader("content-type", "text/html");
      response.end(
        "<!doctype html><title>Test page</title><body style='font-family:sans-serif'><h1>Plover test page</h1><p>Nothing to see here.</p></body>",
      );
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as { port: number };
    await use(`http://127.0.0.1:${port}/`);
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
});

export { expect } from "@playwright/test";
