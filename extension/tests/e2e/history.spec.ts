import { expect, shot, test } from "./fixtures";
import { seedHistory } from "./seed";

test("history: seeded tasks, steps, clear confirm", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(seedHistory(Date.now()));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(
    page.getByText(/\d+ tasks finished · \d+ focus blocks/),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Tasks/ }).click();
  await expect(page.getByText("Fix the login bug").first()).toBeVisible();
  const inProgress = page.getByRole("region", { name: "In progress" });
  await expect(inProgress).toBeVisible();
  await expect(inProgress.getByText("Plan next week")).toBeVisible();
  await expect(
    inProgress.getByText(
      "0 of 1 step · 2 blocks · 1 h 4 m so far · last worked today",
    ),
  ).toBeVisible();
  await inProgress.getByRole("button", { name: /Steps/ }).click();
  await expect(inProgress.getByText("List deadlines")).toBeVisible();
  await inProgress.getByRole("button", { name: /Steps/ }).click();
  await expect(inProgress.getByText("List deadlines")).toHaveCount(0);
  await shot(page, "history-1-list");

  await page.getByRole("textbox", { name: "Search tasks" }).fill("plan next");
  await expect(inProgress.getByText("Plan next week")).toBeVisible();
  await expect(page.getByText("Fix the login bug")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search tasks" }).fill("login");
  await expect(inProgress).toHaveCount(0);
  await expect(page.getByText("Fix the login bug").first()).toBeVisible();
  await page.getByRole("textbox", { name: "Search tasks" }).fill("");

  await page.getByRole("button", { name: /Steps/ }).first().click();
  await expect(page.locator(".history-steps").first()).toBeVisible();
  await shot(page, "history-2-steps");

  await page.getByRole("button", { name: "Clear history" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await shot(page, "history-3-clear-confirm");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Clear history" }),
  ).toBeVisible();
});

test("history: reachable and consistent with focus time but no finished task", async ({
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
        id: "open-1",
        title: "Plan next week",
        steps: [{ id: "o1", title: "List deadlines", done: false }],
        createdAt: now - 3600000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 3600000,
      },
    ],
    sessions: [
      {
        id: "s0",
        taskId: "open-1",
        phase: "work",
        startedAt: now - 30 * 60000,
        endedAt: now - 5 * 60000,
        completed: true,
        cycleId: "c0",
        pausedMs: 0,
        taskTitle: "Plan next week",
      },
    ],
  });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.getByRole("button", { name: "History" })).toHaveCount(0);
  await popup.getByRole("tab", { name: "Insights" }).click();
  const opened = context.waitForEvent("page");
  await popup.getByRole("button", { name: "See full history" }).click();
  const page = await opened;
  await expect(page).toHaveURL(/task-history\.html$/);
  await expect(
    page.getByText("0 tasks finished · 1 focus block · 25 m focused"),
  ).toBeVisible();
  await page.getByText("All time", { exact: true }).click();
  await expect(
    page.locator(".stat-tile", { hasText: "Focus time" }),
  ).toContainText("25 m");
  await expect(
    page.locator(".stat-tile", { hasText: "Pomodoros" }),
  ).toContainText("1");
});

test("history: tabs move with arrow keys, Home and End as one Tab stop", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(seedHistory(Date.now()));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  const tablist = page.getByRole("tablist", { name: "History view" });
  const names = ["Stats", "Tasks", "Insights"];
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  const first = tab("Stats");
  const second = tab("Tasks");
  const last = tab(names[names.length - 1] as string);
  await expect(tablist).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(names.length);

  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Fix the login bug").first()).toBeVisible();

  for (const name of names.slice(2)) {
    await page.keyboard.press("ArrowRight");
    await expect(tab(name)).toBeFocused();
    await expect(tab(name)).toHaveAttribute("aria-selected", "true");
  }

  await page.keyboard.press("ArrowRight");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("ArrowLeft");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("End");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  for (const name of names.slice(1)) {
    await expect(tab(name)).not.toBeFocused();
    await expect(tab(name)).toHaveAttribute("tabindex", "-1");
  }
  await expect(first).toHaveAttribute("tabindex", "0");
  await expect(page.locator("#history-panel")).toHaveAttribute(
    "aria-labelledby",
    "tab-stats",
  );
});

test("history: By task lists focus per task for the selected day", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const at = (hours: number, minutes = 0) =>
    midnight.getTime() + (hours * 60 + minutes) * 60000;
  const work = ({
    id,
    taskId,
    taskTitle,
    start,
    minutes,
    completed = true,
  }: {
    id: string;
    taskId: string;
    taskTitle: string;
    start: number;
    minutes: number;
    completed?: boolean;
  }) => ({
    id,
    taskId,
    phase: "work",
    startedAt: start,
    endedAt: start + minutes * 60000,
    completed,
    cycleId: id,
    pausedMs: 0,
    taskTitle,
  });
  await seed({
    tasks: [],
    sessions: [
      work({
        id: "w1",
        taskId: "t1",
        taskTitle: "Write report",
        start: at(9),
        minutes: 25,
      }),
      {
        ...work({
          id: "b1",
          taskId: "t1",
          taskTitle: "Write report",
          start: at(9, 25),
          minutes: 5,
        }),
        phase: "shortBreak",
      },
      work({
        id: "w2",
        taskId: "t1",
        taskTitle: "Write report",
        start: at(10),
        minutes: 25,
      }),
      work({
        id: "w3",
        taskId: "t1",
        taskTitle: "Write report",
        start: at(11),
        minutes: 12,
        completed: false,
      }),
      work({
        id: "w4",
        taskId: "t2",
        taskTitle: "Email",
        start: at(13),
        minutes: 25,
      }),
    ],
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);

  await page.getByText("All time", { exact: true }).click();
  const list = page.locator(".by-task li");
  await expect(page.getByRole("heading", { name: "By task" })).toBeVisible();
  await expect(list).toHaveCount(2);
  await expect(list.nth(0)).toContainText("Write report");
  await expect(list.nth(0)).toContainText("1 h 2 m · 3 blocks");
  await expect(list.nth(1)).toContainText("Email");
  await expect(list.nth(1)).toContainText("25 m · 1 block");
  await shot(page, "history-4-by-task");

  await page.getByRole("button", { name: "Previous day" }).click();
  await expect(page.getByText("No focus this day.")).toBeVisible();
  await expect(list).toHaveCount(0);
  await page.getByRole("button", { name: "Next day" }).click();
  await expect(list).toHaveCount(2);
});

test("History applies the selected period to sessions and daily focus", async ({
  page,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const past = new Date();
  past.setDate(past.getDate() - 8);
  const startedAt = past.getTime();
  await seed({
    sessions: [
      {
        id: "past",
        phase: "work",
        taskId: null,
        startedAt,
        endedAt: startedAt + 1500000,
        completed: true,
      },
    ],
  });
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  await page.getByText("Today", { exact: true }).click();
  await expect(page.locator(".history-row")).toHaveCount(0);
  await expect(page.getByText("No focus this day.")).toBeVisible();
  await page.getByText("All time", { exact: true }).click();
  await expect(page.locator(".history-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Previous week" }).click();
  await page.getByLabel("Previous day").click();
  await expect(page.locator(".by-task li")).toContainText("25 m");
});
