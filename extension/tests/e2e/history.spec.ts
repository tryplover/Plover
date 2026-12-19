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
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(
    p.getByText(/\d+ tasks finished · \d+ focus blocks/),
  ).toBeVisible();
  await p.getByRole("tab", { name: /Tasks/ }).click();
  await expect(p.getByText("Fix the login bug").first()).toBeVisible();
  const inProgress = p.getByRole("region", { name: "In progress" });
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
  await shot(p, "history-1-list");

  await p.getByRole("textbox", { name: "Search tasks" }).fill("plan next");
  await expect(inProgress.getByText("Plan next week")).toBeVisible();
  await expect(p.getByText("Fix the login bug")).toHaveCount(0);
  await p.getByRole("textbox", { name: "Search tasks" }).fill("login");
  await expect(inProgress).toHaveCount(0);
  await expect(p.getByText("Fix the login bug").first()).toBeVisible();
  await p.getByRole("textbox", { name: "Search tasks" }).fill("");

  await p.getByRole("button", { name: /Steps/ }).first().click();
  await expect(p.locator(".history-steps").first()).toBeVisible();
  await shot(p, "history-2-steps");

  await p.getByRole("button", { name: "Clear history" }).click();
  await expect(p.getByRole("button", { name: "Cancel" })).toBeVisible();
  await shot(p, "history-3-clear-confirm");
  await p.getByRole("button", { name: "Cancel" }).click();
  await expect(p.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  await expect(p.getByRole("button", { name: "Clear history" })).toBeVisible();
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
  await expect(popup.getByRole("button", { name: "History" })).toBeVisible();

  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(
    p.getByText("0 tasks finished · 1 focus block · 25 m focused"),
  ).toBeVisible();
  await p.getByText("All time", { exact: true }).click();
  await expect(
    p.locator(".stat-tile", { hasText: "Focus time" }),
  ).toContainText("25 m");
  await expect(p.locator(".stat-tile", { hasText: "Pomodoros" })).toContainText(
    "1",
  );
});

test("history: tabs move with arrow keys, Home and End as one Tab stop", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(seedHistory(Date.now()));
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/task-history.html`);
  const tablist = p.getByRole("tablist", { name: "History view" });
  const preview = process.env.WXT_PRO_PREVIEW === "true";
  const names = preview ? ["Stats", "Tasks", "Insights"] : ["Stats", "Tasks"];
  const tab = (name: string) => p.getByRole("tab", { name, exact: true });
  const first = tab("Stats");
  const second = tab("Tasks");
  const last = tab(names[names.length - 1] as string);
  await expect(tablist).toBeVisible();
  await expect(p.getByRole("tab")).toHaveCount(names.length);

  await first.focus();
  await p.keyboard.press("ArrowRight");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(p.getByText("Fix the login bug").first()).toBeVisible();

  for (const name of names.slice(2)) {
    await p.keyboard.press("ArrowRight");
    await expect(tab(name)).toBeFocused();
    await expect(tab(name)).toHaveAttribute("aria-selected", "true");
  }

  await p.keyboard.press("ArrowRight");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-selected", "true");

  await p.keyboard.press("ArrowLeft");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-selected", "true");

  await p.keyboard.press("Home");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-selected", "true");

  await p.keyboard.press("End");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-selected", "true");

  await p.keyboard.press("Home");
  await expect(first).toBeFocused();
  await p.keyboard.press("Tab");
  for (const name of names.slice(1)) {
    await expect(tab(name)).not.toBeFocused();
    await expect(tab(name)).toHaveAttribute("tabindex", "-1");
  }
  await expect(first).toHaveAttribute("tabindex", "0");
  await expect(p.locator("#history-panel")).toHaveAttribute(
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
  const at = (h: number, m = 0) => midnight.getTime() + (h * 60 + m) * 60000;
  const work = (
    id: string,
    taskId: string,
    taskTitle: string,
    start: number,
    minutes: number,
    completed = true,
  ) => ({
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
      work("w1", "t1", "Write report", at(9), 25),
      {
        ...work("b1", "t1", "Write report", at(9, 25), 5),
        phase: "shortBreak",
      },
      work("w2", "t1", "Write report", at(10), 25),
      work("w3", "t1", "Write report", at(11), 12, false),
      work("w4", "t2", "Email", at(13), 25),
    ],
  });
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/task-history.html`);

  await p.getByText("All time", { exact: true }).click();
  const list = p.locator(".by-task li");
  await expect(p.getByRole("heading", { name: "By task" })).toBeVisible();
  await expect(list).toHaveCount(2);
  await expect(list.nth(0)).toContainText("Write report");
  await expect(list.nth(0)).toContainText("1 h 2 m · 3 blocks");
  await expect(list.nth(1)).toContainText("Email");
  await expect(list.nth(1)).toContainText("25 m · 1 block");
  await shot(p, "history-4-by-task");

  await p.getByRole("button", { name: "Previous day" }).click();
  await expect(p.getByText("No focus this day.")).toBeVisible();
  await expect(list).toHaveCount(0);
  await p.getByRole("button", { name: "Next day" }).click();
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
