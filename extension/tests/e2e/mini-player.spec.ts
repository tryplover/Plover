import type { Page, Worker } from "@playwright/test";
import { expect, playerBox, shot, test } from "./fixtures";

const VIEWPORT_WIDTH = 1100;
const VIEWPORT_HEIGHT = 800;
const CLOSE_UP = {
  x: VIEWPORT_WIDTH - 360,
  y: VIEWPORT_HEIGHT - 120,
  width: 360,
  height: 120,
};
const TRANSIENT = {
  checkInPending: false,
  checkInTaskId: null,
  nudgeText: null,
  nudgeUntil: 0,
  celebrateUntil: 0,
  extendOffer: false,
  awaitingStart: false,
};

function timer(
  phase: "work" | "shortBreak",
  minutes: number,
  pausedAt: number | null = null,
) {
  const now = Date.now();
  return {
    timer: {
      phase,
      phaseEndsAt: now + minutes * 60_000,
      blocksCompleted: phase === "work" ? 0 : 1,
      pausedAt,
    },
    phaseStartedAt: now,
    cycleId: "c1",
  };
}

async function openPage(context: { newPage(): Promise<Page> }, url: string) {
  const page = await context.newPage();
  await page.setViewportSize({
    width: VIEWPORT_WIDTH,
    height: VIEWPORT_HEIGHT,
  });
  await page.goto(url);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  return page;
}

const readTimer = (sw: Worker) =>
  sw.evaluate(
    async () =>
      (await chrome.storage.local.get("timer")).timer as {
        phase: string;
        pausedAt: number | null;
      },
  );

test("mini player: idle pill starts a block", async ({
  context,
  serviceWorker,
  signIn,
  testPage,
}) => {
  await signIn();
  const page = await openPage(context, testPage);
  await shot(page, "mini-1-idle", CLOSE_UP);

  const idle = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  await page.mouse.click(idle.start.x, idle.start.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).phase)
    .toBe("work");
  await expect(page.locator('iframe[src*="panel.html"]')).toBeHidden();
});

test("mini player: running, pause and resume", async ({
  context,
  serviceWorker,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(timer("work", 18));
  const page = await openPage(context, testPage);
  await shot(page, "mini-2-running", CLOSE_UP);

  const running = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, {
    mode: "running",
  });
  await page.mouse.click(running.pause.x, running.pause.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).pausedAt)
    .not.toBeNull();
  await page.mouse.move(10, 10);
  await shot(page, "mini-3-paused", CLOSE_UP);

  await page.mouse.click(running.pause.x, running.pause.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).pausedAt)
    .toBeNull();
  await expect(page.locator('iframe[src*="panel.html"]')).toBeHidden();
});

test("mini player: break and expand", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(timer("shortBreak", 4));
  const page = await openPage(context, testPage);
  await shot(page, "mini-4-break", CLOSE_UP);

  const running = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, {
    mode: "running",
  });
  await page.mouse.click(running.expand.x, running.expand.y);
  const panel = page.locator('iframe[src*="panel.html"]');
  await expect(panel).toBeVisible();
  await expect(
    panel.contentFrame().getByRole("img", { name: /Plover is/ }),
  ).not.toHaveCount(0);
  await page.mouse.move(10, 10);
  await shot(page, "mini-5-expanded");

  await page.mouse.click(running.expand.x, running.expand.y);
  await expect(panel).toBeHidden();
});

test("mini player: Start next block resumes after a break", async ({
  context,
  serviceWorker,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({
    ...timer("work", 25, Date.now()),
    transient: { ...TRANSIENT, awaitingStart: true },
  });
  const page = await openPage(context, testPage);
  await shot(page, "mini-6-waiting", CLOSE_UP);
  const box = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, { mode: "running" });
  await page.mouse.click(box.left + box.width / 2, box.face.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).pausedAt)
    .toBeNull();
});

test("mini player: a check-in opens the panel and answering closes it", async ({
  context,
  seed,
  signIn,
  testPage,
}) => {
  await signIn();
  await seed(timer("shortBreak", 4));
  const page = await openPage(context, testPage);
  const panel = page.locator('iframe[src*="panel.html"]');
  await expect(panel).toBeHidden();

  await seed({ transient: { ...TRANSIENT, checkInPending: true } });
  await expect(panel).toBeVisible();
  await expect(
    panel
      .contentFrame()
      .getByRole("heading", { name: "Which step did you finish?" }),
  ).toBeVisible();

  await seed({ transient: TRANSIENT });
  await expect(panel).toBeHidden();
});

test("mini player: a panel the user opened stays open after a nudge ends", async ({
  context,
  seed,
  signIn,
  testPage,
}) => {
  await signIn();
  await seed(timer("work", 18));
  const page = await openPage(context, testPage);
  const panel = page.locator('iframe[src*="panel.html"]');
  const running = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, {
    mode: "running",
  });
  await page.mouse.click(running.expand.x, running.expand.y);
  await expect(panel).toBeVisible();

  await seed({
    transient: {
      ...TRANSIENT,
      nudgeText: "Still on it?",
      nudgeUntil: Date.now() + 60_000,
    },
  });
  await page.waitForTimeout(500);
  await seed({ transient: TRANSIENT });
  await page.waitForTimeout(500);
  await expect(panel).toBeVisible();
});

test("mini player: a stopwatch shows its time and opens the panel", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    plan: { plan: "paid", checkedAt: now, trialEndsAt: null },
    stopwatch: {
      taskId: null,
      taskTitle: null,
      startedAt: now - 754_000,
      pausedAt: now,
      pausedMs: 0,
    },
  });
  const page = await openPage(context, testPage);
  await shot(page, "mini-stopwatch", CLOSE_UP);
  const player = playerBox(VIEWPORT_WIDTH, VIEWPORT_HEIGHT, {
    mode: "stopwatch",
  });
  const iframe = page.locator('iframe[src*="panel.html"]');
  await page.mouse.click(player.left + 80, player.expand.y);
  await page.waitForTimeout(500);
  await expect(iframe).toHaveCount(0);
  await page.mouse.click(player.expand.x, player.expand.y);
  await expect(iframe).toBeVisible();
});
