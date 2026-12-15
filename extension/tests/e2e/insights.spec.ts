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
  await seed({
    sessions: [
      {
        id: "session",
        taskTitle: "Plan launch",
        taskId: "task",
        phase: "work",
        startedAt,
        endedAt: startedAt + 1800000,
        pausedMs: 300000,
        completed: true,
      },
    ],
  });
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(page.getByRole("tab", { name: "Stats" })).toBeVisible();
  const insights = page.getByRole("tab", { name: "Insights" });
  if (process.env.WXT_PRO_PREVIEW !== "true") {
    await expect(insights).toHaveCount(0);
    return;
  }
  await insights.click();
  await expect(page.locator(".activity-day")).toHaveCount(28);
  await expect(page.locator(".by-task li")).toContainText("Plan launch");
  const today = page.locator(".activity-day").last();
  await today.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".day-detail")).toContainText("25 m focused");
  await expect(page.locator(".activity-day").nth(26)).toBeFocused();
  await seed({ sessions: [] });
  await expect(
    page.getByText("Start a focus session to see your activity here."),
  ).toBeVisible();
  await expect(page.getByText("Plan launch")).toHaveCount(0);
});
