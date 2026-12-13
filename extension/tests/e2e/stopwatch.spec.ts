import { expect, test } from "./fixtures";

test("Pro stopwatch survives popup closure and permits stop after a downgrade", async ({
  signIn,
  seed,
  context,
  extensionId,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  const url = `chrome-extension://${extensionId}/popup.html`;
  await page.goto(url);
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  const launcher = page.getByRole("button", { name: /Stopwatch/ });
  await expect(launcher).toHaveCount(0);
  await seed({ plan: { plan: "paid", checkedAt: Date.now() } });
  await launcher.click();
  const watch = page.getByRole("dialog", { name: "Stopwatch" });
  await watch.getByRole("button", { name: "Start", exact: true }).click();
  await expect(watch.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto(url);
  await reopened.getByRole("button", { name: "Stopwatch running" }).click();
  const active = reopened.getByRole("dialog", { name: "Stopwatch" });
  await expect(active.getByRole("timer")).toHaveText(
    /00:00:0[1-9]|00:00:[1-5]\d/,
  );
  await seed({ plan: { plan: "free", checkedAt: Date.now() } });
  await active.getByRole("button", { name: "Stop" }).click();
  await expect(active.getByText("Stopped")).toBeVisible();
  await expect(active.getByRole("button", { name: "Start over" })).toHaveCount(
    0,
  );
  await reopened.keyboard.press("Escape");
  await expect(active).toBeHidden();
  await expect(reopened.getByRole("button", { name: /Stopwatch/ })).toHaveCount(
    0,
  );
});
