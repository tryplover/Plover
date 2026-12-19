import { expect, playerBox, shot, test } from "./fixtures";

const BUDDY = playerBox(1280, 720, { mode: "running" }).face;

test("panel grows to show the timer controls of a running block", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Fix the login bug",
        steps: [
          { id: "s1", title: "Reproduce it", done: false },
          { id: "s2", title: "Write a failing test", done: false },
          { id: "s3", title: "Patch the token refresh", done: false },
          { id: "s4", title: "Ship it", done: false },
        ],
        createdAt: now - 60_000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000,
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now + 25 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now,
    cycleId: "c1",
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await page.mouse.click(BUDDY.x, BUDDY.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  const pause = iframe.contentFrame().getByRole("button", { name: "Pause" });
  await expect(pause).toBeVisible();
  await expect(pause).toBeInViewport({ ratio: 1 });
  await shot(page, "panel-height-running");
});

test("panel fits its content when the content is short", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 1200).face;
  await page.mouse.click(face.x, face.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  const frame = await (await iframe.elementHandle())?.contentFrame();
  await expect
    .poll(async () => {
      const content = await frame?.evaluate(() =>
        Math.ceil(
          document.getElementById("root")?.getBoundingClientRect().height ?? 0,
        ),
      );
      const shown = (await iframe.boundingBox())?.height ?? 0;
      return content ? Math.abs(shown - content) : Infinity;
    })
    .toBeLessThanOrEqual(1);
});

test("a long task scrolls its steps so the timer and Pause stay in the frame", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title:
          "Resume the thesis chapter: fix every build error and get the review ready",
        steps: Array.from({ length: 7 }, (_, index) => ({
          id: `s${index}`,
          title: `Step ${index + 1}: reproduce the failing chapter build on a clean checkout of the thesis repo`,
          done: false,
        })),
        createdAt: now - 60_000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000,
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now + 25 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now,
    cycleId: "c1",
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await page.mouse.click(1280 - 16 - 32, 800 - 16 - 35);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  const frame = iframe.contentFrame();
  const pause = frame.getByRole("button", { name: "Pause" });
  await expect(pause).toBeVisible();
  await expect(pause).toBeInViewport({ ratio: 1 });
  await expect(frame.getByText(/^\d\d:\d\d$/).first()).toBeInViewport({
    ratio: 1,
  });
  for (const name of ["Skip to break", "Save for later", "Mark task done"])
    await expect(frame.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  const list = await frame.locator(".plover-steps-active").boundingBox();
  const cur = await frame.locator(".plover-step-current").boundingBox();
  if (!list || !cur) throw new Error("steps not rendered");
  expect(cur.y).toBeGreaterThanOrEqual(list.y - 1);
  expect(cur.y + cur.height).toBeLessThanOrEqual(list.y + list.height + 1);
  await shot(page, "panel-height-long-task");
});
