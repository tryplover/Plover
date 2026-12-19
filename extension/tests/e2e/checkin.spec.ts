import { expect, shot, test } from "./fixtures";

test("check-in replaces the step list and sits above the timer", async ({
  context,
  extensionId,
  signIn,
  seed,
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
        ],
        createdAt: now - 60_000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000,
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "shortBreak",
      phaseEndsAt: now + 5 * 60_000,
      blocksCompleted: 1,
      pausedAt: null,
    },
    phaseStartedAt: now,
    cycleId: "c1",
    transient: {
      checkInPending: true,
      checkInTaskId: "t1",
      nudgeText: null,
      nudgeUntil: 0,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: false,
    },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(
    page.getByRole("heading", { name: "Which step did you finish?" }),
  ).toBeVisible();
  await expect(page.getByText("Reproduce it")).toHaveCount(1);
  await expect(page.getByText("Write a failing test")).toHaveCount(1);
  await expect(
    page.getByRole("checkbox", { name: "Reproduce it" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Mark task done" }),
  ).toHaveCount(0);
  await expect(
    page.locator(".plover-card-fill .plover-eyebrow", {
      hasText: "Fix the login bug",
    }),
  ).toBeVisible();

  const checkIn = await page
    .getByRole("heading", { name: "Which step did you finish?" })
    .boundingBox();
  const pause = await page.getByRole("button", { name: "Pause" }).boundingBox();
  if (!checkIn || !pause) throw new Error("no bounding box");
  expect(checkIn.y).toBeGreaterThanOrEqual(0);
  expect(checkIn.y + checkIn.height).toBeLessThanOrEqual(600);
  expect(checkIn.y).toBeLessThan(pause.y);
  await shot(page, "checkin-single-list");

  await page.getByRole("button", { name: "Reproduce it" }).focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("heading", { name: "Which step did you finish?" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
  await expect(page.locator(".plover-sr")).toHaveText(
    "Reproduce it done. Next: Write a failing test.",
  );
  await expect(
    page.getByRole("checkbox", { name: "Reproduce it" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Mark task done" }),
  ).toBeVisible();
});

test("idle check-in: focus lands on the task box and a later start is not yanked", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Fix the login bug",
        steps: [{ id: "s1", title: "Reproduce it", done: false }],
        createdAt: now - 60_000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000,
      },
    ],
    activeTaskId: null,
    transient: {
      checkInPending: true,
      checkInTaskId: "t1",
      nudgeText: null,
      nudgeUntil: 0,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: false,
    },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(
    page.getByRole("heading", { name: "Which step did you finish?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "None yet" }).focus();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("heading", { name: "Which step did you finish?" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "What are you working on?" }),
  ).toBeFocused();
  await expect(page.locator(".plover-sr")).toHaveText("Check-in skipped.");

  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: "Start Fix the login bug" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
});

test("check-in keeps focus when awaitingStart is also true", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Fix the login bug",
        steps: [{ id: "s1", title: "Reproduce it", done: false }],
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
      blocksCompleted: 1,
      pausedAt: now,
    },
    phaseStartedAt: now,
    cycleId: "c1",
    transient: {
      checkInPending: true,
      checkInTaskId: "t1",
      nudgeText: null,
      nudgeUntil: 0,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: true,
    },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(
    page.getByRole("heading", { name: "Which step did you finish?" }),
  ).toBeFocused();

  await page.getByRole("button", { name: "None yet" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Start" })).toBeFocused();
});
