import type { Page, Worker } from "@playwright/test";
import { expect, playerBox, shot, test } from "./fixtures";

const plan = (kind: "free" | "paid") => ({ plan: kind, checkedAt: Date.now() });

async function openPopup(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator(".plover-panel > :not(svg)").first()).toBeVisible();
}

async function storedWorkMinutes(serviceWorker: Worker) {
  return serviceWorker.evaluate(async () => {
    const { settings } = await chrome.storage.sync.get("settings");
    return (settings as { workMinutes?: number } | undefined)?.workMinutes;
  });
}

function workSession(id: string, daysAgo: number, minutes: number) {
  // A session counts on the day it started, so one ending now is yesterday's just after midnight.
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const startedAt = midnight.setDate(midnight.getDate() - daysAgo);
  const endedAt = startedAt + minutes * 60_000;
  return {
    id,
    taskId: null,
    phase: "work",
    startedAt,
    endedAt,
    completed: true,
    cycleId: `c-${id}`,
    pausedMs: 0,
    taskTitle: null,
  };
}

test("popup opens on the timer; Start timer runs an anonymous block of the chosen length", async ({
  page,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: plan("free") });
  await openPopup(page, extensionId);
  await expect(page.getByRole("tab", { name: "Timer" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "History" })).toHaveCount(0);
  await expect(page.getByText("What are you working on?")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Just 5 min" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start timer" })).toBeFocused();
  await expect(page.locator(".plover-timer-start .plover-clock")).toHaveText(
    "25:00",
  );
  await expect(page.getByText("Custom lengths with Pro.")).toBeVisible();
  await expect(page.getByRole("spinbutton")).toHaveCount(0);

  await page.getByText("15 min", { exact: true }).click();
  await expect(page.locator(".plover-timer-start .plover-clock")).toHaveText(
    "15:00",
  );
  await expect.poll(() => storedWorkMinutes(serviceWorker)).toBe(15);
  await shot(page, "popup-timer-free");

  const before = Date.now();
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
  const local = await serviceWorker.evaluate(() =>
    chrome.storage.local.get(["timer", "activeTaskId"]),
  );
  const timer = local.timer as { phase: string; phaseEndsAt: number };
  expect(timer.phase).toBe("work");
  expect(timer.phaseEndsAt - before).toBeGreaterThan(14 * 60_000);
  expect(timer.phaseEndsAt - before).toBeLessThanOrEqual(15 * 60_000 + 5_000);
  expect(local.activeTaskId ?? null).toBeNull();
});

test("Pro sets any length with the stepper", async ({
  page,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: plan("paid") });
  await openPopup(page, extensionId);
  await expect(page.getByText("Custom lengths with Pro.")).toHaveCount(0);
  const length = page.getByRole("spinbutton", { name: "Any length" });
  await length.fill("40");
  await length.press("Enter");
  await expect(page.locator(".plover-timer-start .plover-clock")).toHaveText(
    "40:00",
  );
  await expect.poll(() => storedWorkMinutes(serviceWorker)).toBe(40);
  await length.press("ArrowUp");
  await expect.poll(() => storedWorkMinutes(serviceWorker)).toBe(41);
  await shot(page, "popup-timer-pro");
});

test("a picked task shows on the timer and can be cleared", async ({
  page,
  extensionId,
  serviceWorker,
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
        steps: [],
        createdAt: now,
        doneAt: null,
        parked: null,
        lastActiveAt: now,
      },
    ],
    activeTaskId: "t1",
  });
  await openPopup(page, extensionId);
  await expect(page.getByText("Working on: Fix the login bug")).toBeVisible();
  await page
    .getByRole("button", { name: "Clear task: Fix the login bug" })
    .click();
  await expect(page.getByText("Working on: Fix the login bug")).toHaveCount(0);
  expect(
    (
      await serviceWorker.evaluate(() =>
        chrome.storage.local.get("activeTaskId"),
      )
    ).activeTaskId,
  ).toBeNull();
});

test("the Tasks form closes with Escape and gives focus back to Add a task", async ({
  page,
  extensionId,
  signIn,
}) => {
  await signIn();
  await openPopup(page, extensionId);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(
    page.getByRole("heading", { name: "What's on your plate?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add my own task" }).click();
  const input = page.getByRole("textbox", { name: "What are you working on?" });
  await expect(input).toBeFocused();
  await shot(page, "popup-tasks-form");
  await page.keyboard.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add my own task" }),
  ).toBeFocused();
});

test("a task idea fills in the title and tiny steps, ready to start", async ({
  page,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await openPopup(page, extensionId);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await shot(page, "popup-tasks-ideas");
  await page.getByRole("button", { name: "Write an essay" }).click();
  const title = page.getByRole("textbox", { name: "What are you working on?" });
  await expect(title).toBeFocused();
  await shot(page, "popup-tasks-idea-picked");
  await page.keyboard.type("Essay on Hamlet");
  await expect(title).toHaveValue("Essay on Hamlet");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(
    page.getByRole("heading", { name: "Essay on Hamlet" }),
  ).toBeVisible();
  const { tasks } = await serviceWorker.evaluate(() =>
    chrome.storage.local.get<{ tasks: { steps: { title: string }[] }[] }>(
      "tasks",
    ),
  );
  expect(tasks[0]?.steps.map((step) => step.title)).toEqual([
    "Open the doc",
    "Write a messy line",
    "List three points",
  ]);
});

test("Insights tab: empty, then totals, the Free note and the full history", async ({
  page,
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: plan("free") });
  await openPopup(page, extensionId);
  await page.getByRole("tab", { name: "Insights" }).click();
  await expect(
    page.getByText("Finish your first focus block to see it here."),
  ).toBeVisible();

  await seed({ sessions: [workSession("a", 0, 25), workSession("b", 1, 50)] });
  await expect(page.locator(".plover-insights-total").first()).toContainText(
    "25 m",
  );
  await expect(page.locator(".plover-week-strip li")).toHaveCount(7);
  await expect(page.getByRole("button", { name: /Upgrade/ })).toHaveCount(0);

  await seed({
    sessions: [
      workSession("a", 0, 25),
      workSession("b", 1, 50),
      workSession("old", 20, 25),
    ],
  });
  await expect(page.getByText("Free shows the last 7 days.")).toBeVisible();
  await shot(page, "popup-insights-free");

  await seed({ plan: plan("paid") });
  await expect(page.getByRole("button", { name: /Upgrade/ })).toHaveCount(0);

  const opened = context.waitForEvent("page");
  await page.getByRole("button", { name: "See full history" }).click();
  await expect(await opened).toHaveURL(/task-history\.html$/);
});

test("in-page panel: Add a task opens the form in place of the timer card", async ({
  context,
  serviceWorker,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ calendarHintDismissed: true });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const face = playerBox(1280, 900).face;
  await page.mouse.click(face.x, face.y);
  const iframe = page.locator('iframe[src*="panel.html"]');
  await expect(iframe).toBeVisible();
  const frame = iframe.contentFrame();
  await frame.getByRole("button", { name: "Add a task" }).click();
  const input = frame.getByRole("textbox", {
    name: "What are you working on?",
  });
  await expect(input).toBeFocused();
  await expect(frame.locator(".plover-timer-start")).toHaveCount(0);
  await shot(page, "panel-task-form");
  await page.keyboard.press("Escape");
  await expect(input).toHaveCount(0);
  await expect(iframe).toBeVisible();
  await expect(frame.getByRole("button", { name: "Add a task" })).toBeFocused();

  await frame.getByRole("button", { name: "Add a task" }).click();
  await input.fill("Write the intro");
  await frame.getByRole("button", { name: "Start timer" }).click();
  await expect(frame.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(
    frame.getByRole("heading", { name: "Write the intro" }),
  ).toBeVisible();
  const tasks = await serviceWorker.evaluate(() =>
    chrome.storage.local.get("tasks"),
  );
  expect(
    (tasks.tasks as { title: string }[]).map((task) => task.title),
  ).toContain("Write the intro");
});
