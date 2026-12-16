import { expect, test } from "./fixtures";

test("History only exposes insights in a preview build", async ({
  page,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(9, 0, 0, 0);
  const startedAt = yesterday.getTime();
  const recent = {
    id: "session",
    taskTitle: "Plan launch",
    taskId: "task",
    phase: "work",
    startedAt,
    endedAt: startedAt + 1800000,
    pausedMs: 300000,
    completed: true,
  };
  const free = { plan: "free", checkedAt: Date.now() };
  await seed({ sessions: [recent], plan: free });
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(page.getByRole("tab", { name: "Stats" })).toBeVisible();
  const insights = page.getByRole("tab", { name: "Insights" });
  if (process.env.WXT_PRO_PREVIEW !== "true") {
    await expect(insights).toHaveCount(0);
    return;
  }
  await insights.click();
  await expect(page.locator(".activity-day")).toHaveCount(7);
  await expect(page.locator(".by-task li")).toContainText("Plan launch");
  const today = page.locator(".activity-day").last();
  await today.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".day-detail")).toContainText("25 m focused");
  await expect(page.locator(".activity-day").nth(5)).toBeFocused();
  await page.keyboard.press("End");
  await expect(today).toBeFocused();
  const note = page.getByText("Free shows the last 7 days.", { exact: false });
  await expect(note).toHaveCount(0);
  const oldStart = startedAt - 35 * 86400000;
  const older = {
    ...recent,
    id: "older",
    taskId: "previous",
    taskTitle: "Earlier project",
    startedAt: oldStart,
    endedAt: oldStart + 1800000,
  };
  await seed({ sessions: [older, recent] });
  await expect(note).toBeVisible();
  await expect(page.locator(".insight-weeks")).toHaveCount(0);
  await expect(page.getByText("Earlier project")).toHaveCount(0);
  const idle = {
    phase: "idle",
    phaseEndsAt: 0,
    pausedAt: null,
    blocksCompleted: 0,
  };
  await seed({
    timer: { ...idle, phase: "work", phaseEndsAt: Date.now() + 60000 },
  });
  await expect(note).toHaveCount(0);
  await seed({ timer: idle });
  await expect(note).toBeVisible();
  await seed({ transient: { checkInPending: true } });
  await expect(note).toHaveCount(0);
  await seed({ transient: { checkInPending: false } });
  await expect(note).toBeVisible();
  await seed({
    plan: {
      plan: "paid",
      checkedAt: Date.now(),
      trialEndsAt: Date.now() + 7 * 86400000,
    },
  });
  await expect(page.locator(".activity-day")).toHaveCount(28);
  await expect(page.locator(".insight-weeks li")).toHaveCount(4);
  await expect(note).toHaveCount(0);
  await page.getByRole("button", { name: "Earlier 28 days" }).click();
  await expect(page.getByText("Earlier project")).toBeVisible();
  await seed({ plan: free });
  await expect(note).toBeVisible();
  await expect(page.locator(".activity-day")).toHaveCount(7);
  await expect(page.getByText("Earlier project")).toHaveCount(0);
  await seed({ sessions: [] });
  await expect(
    page.getByText("Start a focus session to see your activity here."),
  ).toBeVisible();
  await expect(page.getByText("Plan launch")).toHaveCount(0);
});
