import type { Page } from "@playwright/test";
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

test("a short window keeps the idle panel full size and Start timer in view", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ plan: { plan: "paid", checkedAt: Date.now() } });
  const page = await context.newPage();
  const { iframe, frame } = await openPanel(page, testPage, 560);
  const box = await iframe.boundingBox();
  if (!box) throw new Error("panel not shown");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(560);
  const start = frame.getByRole("button", { name: "Start timer" });
  await expect(start).toBeInViewport({ ratio: 1 });
  const focusMode = frame.getByRole("switch", { name: "Focus mode" });
  await expect(focusMode).not.toBeInViewport({ ratio: 1 });
  await iframe.hover();
  await page.mouse.wheel(0, 2000);
  await expect(focusMode).toBeInViewport({ ratio: 1 });
  await start.click();
  await expect(frame.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("the idle bird hides on a short window and comes back on a tall one", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  const page = await context.newPage();
  const { frame } = await openPanel(page, testPage, 560);
  const bird = frame.getByRole("img", { name: /plover/i }).first();
  await expect(bird).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 1000 });
  await expect(bird).toBeVisible();
});

test("the end-focus dialog fits a short window, and Escape closes only the dialog", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({
    calendarHintDismissed: true,
    focus: {
      on: true,
      startedAt: Date.now() - 5 * 60_000,
      heldSites: ["example.com"],
      unlock: null,
    },
  });
  const page = await context.newPage();
  const { frame } = await openPanel(page, testPage, 430);
  const focusMode = frame.getByRole("switch", { name: "Focus mode" });
  await focusMode.click();
  const dialog = frame.getByRole("dialog", { name: "Turn off focus mode?" });
  await expect(dialog.getByRole("heading")).toBeInViewport({ ratio: 1 });
  await expect(
    dialog.getByRole("button", { name: "Keep going" }),
  ).toBeInViewport({ ratio: 1 });
  await shot(page, "panel-short-end-focus");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(focusMode).toBeVisible();
  await expect(focusMode).toBeFocused();
});

test("a running stopwatch keeps its full width in a short window", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    plan: { plan: "paid", checkedAt: now },
    stopwatch: {
      startedAt: now - 60_000,
      pausedAt: null,
      pausedMs: 0,
      taskId: null,
    },
  });
  const page = await context.newPage();
  const { frame } = await openPanel(page, testPage, 450, "stopwatch");
  for (const name of ["Pause", "Stop & save"])
    await expect(frame.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
});

test("a very short window still shows the whole panel", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 250 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 250).face;
  await page.mouse.click(face.x, face.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  await expect
    .poll(async () => (await iframe.boundingBox())?.y ?? -1)
    .toBeGreaterThanOrEqual(0);
  const heights: number[] = [];
  const sampledUntil = Date.now() + 500;
  while (Date.now() < sampledUntil) {
    heights.push((await iframe.boundingBox())?.height ?? 0);
    await page.waitForTimeout(5);
  }
  expect(Math.min(...heights)).toBeGreaterThan(100);
  const box = await iframe.boundingBox();
  if (!box) throw new Error("panel not shown");
  expect(box.y + box.height).toBeLessThanOrEqual(250);
  expect(box.height).toBeGreaterThan(100);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the panel's corners show the page, not the tray colour (${scheme})`, async ({
    context,
    signIn,
    seed,
    testPage,
  }) => {
    await signIn();
    await seed({ calendarHintDismissed: true });
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(testPage);
    await expect(page.locator("plover-buddy")).toBeAttached({
      timeout: 15_000,
    });
    await page.waitForTimeout(1000);
    const face = playerBox(1280, 900).face;
    await page.mouse.click(face.x, face.y);
    const iframe = page.locator('iframe[src*="panel.html"]');
    await expect(iframe).toBeVisible();
    await page.waitForTimeout(500);
    const box = await iframe.boundingBox();
    if (!box) throw new Error("panel not shown");
    const png = await page.screenshot({
      clip: { x: box.x, y: box.y, width: 3, height: 3 },
    });
    const pixel = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
      return Array.from(ctx?.getImageData(0, 0, 1, 1).data ?? []);
    }, png.toString("base64"));
    expect(
      pixel.slice(0, 3).every((channel) => channel >= 235),
      `corner pixel ${pixel}`,
    ).toBe(true);
  });
}

async function openPanel(
  page: Page,
  testPage: string,
  height: number,
  mode: "idle" | "running" | "stopwatch" = "idle",
) {
  await page.setViewportSize({ width: 1280, height });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, height, { mode }).face;
  await page.mouse.click(face.x, face.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  await expect
    .poll(async () => Math.round((await iframe.boundingBox())?.width ?? 0))
    .toBe(320);
  return { iframe, frame: iframe.contentFrame() };
}

function runningTask(steps: number) {
  const now = Date.now();
  return {
    tasks: [
      {
        id: "t1",
        title: "Write the intro of my history essay",
        steps: Array.from({ length: steps }, (_, index) => ({
          id: `s${index}`,
          title: `Step ${index + 1}`,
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
  };
}

test("a running panel keeps its full width at 720 px: the ring sits beside its controls and the steps scroll", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(runningTask(9));
  const page = await context.newPage();
  const { iframe, frame } = await openPanel(page, testPage, 720, "running");
  const panel = await iframe.boundingBox();
  if (!panel) throw new Error("panel not shown");
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(720);

  const ring = await frame.locator(".plover-ring").boundingBox();
  const pause = await frame
    .getByRole("button", { name: "Pause" })
    .boundingBox();
  if (!ring || !pause) throw new Error("no timer card");
  expect(Math.round(ring.width)).toBe(104);
  expect(pause.x).toBeGreaterThan(ring.x + ring.width);
  expect(Math.round(pause.width)).toBeGreaterThanOrEqual(44);

  await expect(
    frame.getByRole("switch", { name: "Focus mode" }),
  ).toBeInViewport({ ratio: 1 });
  const more = frame.getByRole("button", { name: /^\d+ more steps? ↓$/ });
  await expect(more).toBeInViewport({ ratio: 1 });
  await more.focus();
  await expect(async () => {
    if (await more.count()) await more.press("Enter", { timeout: 500 });
    await expect(more).toHaveCount(0, { timeout: 500 });
  }).toPass();
  await expect(
    frame.getByRole("checkbox", { name: "Step 9" }),
  ).toBeInViewport();
  await shot(page, "panel-height-short-running");
});

test("in a very short window the running panel scrolls and the keyboard reaches every control", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(runningTask(5));
  const page = await context.newPage();
  const { iframe, frame } = await openPanel(page, testPage, 420, "running");
  await expect(frame.getByRole("button", { name: "Pause" })).toBeInViewport({
    ratio: 1,
  });
  const focusMode = frame.getByRole("switch", { name: "Focus mode" });
  await expect(focusMode).not.toBeInViewport();
  await frame.getByRole("button", { name: "Settings" }).focus();
  const reached: string[] = [];
  for (let press = 0; press < 20; press++) {
    await page.keyboard.press("Tab");
    const focused = frame.locator(":focus");
    await expect(focused).toBeInViewport({ ratio: 0.9 });
    reached.push(
      await focused.evaluate(
        (el) => el.getAttribute("aria-label") ?? el.textContent ?? "",
      ),
    );
    if (await focusMode.evaluate((el) => el === document.activeElement)) break;
  }
  expect(reached.slice(0, 4)).toEqual([
    "Skip to break",
    "Pause",
    "Mark task done",
    "Save for later",
  ]);
  await expect(focusMode).toBeFocused();
  const box = await iframe.boundingBox();
  if (!box) throw new Error("panel not shown");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(420);
  await shot(page, "panel-height-very-short-running");
});

const TRANSIENT = {
  checkInPending: false,
  checkInTaskId: null as string | null,
  nudgeText: null,
  nudgeUntil: 0,
  celebrateUntil: 0,
  extendOffer: false,
  awaitingStart: false,
};
const ASKING = { ...TRANSIENT, checkInPending: true, checkInTaskId: "t1" };

for (const [name, transient] of [
  ["Which step did you finish?", ASKING],
  ["Start", { ...TRANSIENT, awaitingStart: true }],
] as const) {
  test(`a scrolled short panel comes back to the top for "${name}"`, async ({
    context,
    signIn,
    seed,
    testPage,
  }) => {
    await signIn();
    await seed(runningTask(9));
    const page = await context.newPage();
    const { iframe, frame } = await openPanel(page, testPage, 520, "running");
    await iframe.hover();
    // A busy browser can drop a wheel event sent into an iframe.
    await expect(async () => {
      await page.mouse.wheel(0, 2000);
      await expect(
        frame.getByRole("switch", { name: "Focus mode" }),
      ).toBeInViewport({ ratio: 1, timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await seed({ transient });
    const prompt = frame
      .getByRole("heading", { name })
      .or(frame.getByRole("button", { name, exact: true }));
    await expect(prompt).toBeInViewport({ ratio: 1 });
  });
}

test("a long task title leaves the check-in room for two steps", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const running = runningTask(9);
  await seed({
    ...running,
    tasks: running.tasks.map((task) => ({
      ...task,
      title: "Write a long title ".repeat(24).trim(),
    })),
    transient: ASKING,
  });
  const page = await context.newPage();
  const { frame } = await openPanel(page, testPage, 720, "running");
  for (const step of ["Step 1", "Step 2"])
    await expect(
      frame.getByRole("button", { name: step, exact: true }),
    ).toBeInViewport({ ratio: 0.95 });
});

test("Save for later can be hit across 44 px without covering its neighbours", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed(runningTask(5));
  const page = await context.newPage();
  const { frame } = await openPanel(page, testPage, 720, "running");
  const hitHeight = (name: string) =>
    frame.getByRole("button", { name }).evaluate((button) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const middle = left + width / 2;
      let hits = 0;
      for (let row = top - 20; row < top + height + 20; row++)
        if (button.contains(document.elementFromPoint(middle, row))) hits++;
      return hits;
    });
  expect(await hitHeight("Save for later")).toBeGreaterThanOrEqual(43);
  expect(await hitHeight("Pause")).toBeGreaterThanOrEqual(43);
});

for (const phase of ["work", "shortBreak", "longBreak"] as const) {
  test(`the time and phase stay inside the panel's ring (${phase})`, async ({
    context,
    signIn,
    seed,
    testPage,
  }) => {
    await signIn();
    const running = runningTask(5);
    await seed({ ...running, timer: { ...running.timer, phase } });
    const page = await context.newPage();
    const { frame } = await openPanel(page, testPage, 720, "running");
    const spare = await frame.locator(".plover-ring").evaluate((ring) => {
      const circle = ring.querySelector(".plover-ring-inner");
      if (!circle) throw new Error("no ring");
      const inner = circle.getBoundingClientRect();
      const centreX = inner.left + inner.width / 2;
      const centreY = inner.top + inner.height / 2;
      const farthest = [...ring.querySelectorAll(".plover-ring-text p")]
        .flatMap((line) => {
          const text = document.createRange();
          text.selectNodeContents(line);
          return [...text.getClientRects()];
        })
        .flatMap(({ left, right, top, bottom }) =>
          [left, right].flatMap((edge) =>
            [top, bottom].map((side) =>
              Math.hypot(edge - centreX, side - centreY),
            ),
          ),
        );
      return inner.width / 2 - Math.max(...farthest);
    });
    await shot(page, `panel-ring-${phase}`);
    expect(spare).toBeGreaterThanOrEqual(1);
  });
}
