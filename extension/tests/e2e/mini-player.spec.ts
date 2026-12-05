import type { Page, Worker } from "@playwright/test";
import { expect, playerBox, shot, test } from "./fixtures";

const W = 1100;
const H = 800;
const CLOSE_UP = { x: W - 360, y: H - 120, width: 360, height: 120 };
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
  const p = await context.newPage();
  await p.setViewportSize({ width: W, height: H });
  await p.goto(url);
  await expect(p.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await p.waitForTimeout(1000);
  return p;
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
  const p = await openPage(context, testPage);
  await shot(p, "mini-1-idle", CLOSE_UP);

  const idle = playerBox(W, H);
  await p.mouse.click(idle.start.x, idle.start.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).phase)
    .toBe("work");
  await expect(p.locator('iframe[src*="panel.html"]')).toBeHidden();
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
  const p = await openPage(context, testPage);
  await shot(p, "mini-2-running", CLOSE_UP);

  const running = playerBox(W, H, { mode: "running" });
  await p.mouse.click(running.pause.x, running.pause.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).pausedAt)
    .not.toBeNull();
  await p.mouse.move(10, 10);
  await shot(p, "mini-3-paused", CLOSE_UP);

  await p.mouse.click(running.pause.x, running.pause.y);
  await expect
    .poll(async () => (await readTimer(serviceWorker)).pausedAt)
    .toBeNull();
  await expect(p.locator('iframe[src*="panel.html"]')).toBeHidden();
});

test("mini player: break and expand", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(timer("shortBreak", 4));
  const p = await openPage(context, testPage);
  await shot(p, "mini-4-break", CLOSE_UP);

  const running = playerBox(W, H, { mode: "running" });
  await p.mouse.click(running.expand.x, running.expand.y);
  const panel = p.locator('iframe[src*="panel.html"]');
  await expect(panel).toBeVisible();
  await expect(
    panel.contentFrame().getByRole("img", { name: /Plover is/ }),
  ).not.toHaveCount(0);
  await p.mouse.move(10, 10);
  await shot(p, "mini-5-expanded");

  await p.mouse.click(running.expand.x, running.expand.y);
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
  const p = await openPage(context, testPage);
  await shot(p, "mini-6-waiting", CLOSE_UP);
  const box = playerBox(W, H, { mode: "running" });
  await p.mouse.click(box.left + box.width / 2, box.face.y);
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
  const p = await openPage(context, testPage);
  const panel = p.locator('iframe[src*="panel.html"]');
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
  const p = await openPage(context, testPage);
  const panel = p.locator('iframe[src*="panel.html"]');
  const running = playerBox(W, H, { mode: "running" });
  await p.mouse.click(running.expand.x, running.expand.y);
  await expect(panel).toBeVisible();

  await seed({
    transient: {
      ...TRANSIENT,
      nudgeText: "Still on it?",
      nudgeUntil: Date.now() + 60_000,
    },
  });
  await p.waitForTimeout(500);
  await seed({ transient: TRANSIENT });
  await p.waitForTimeout(500);
  await expect(panel).toBeVisible();
});
