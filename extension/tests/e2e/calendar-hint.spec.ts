import { expect, test } from "./fixtures";

test("calendar hint shows when not connected and stays dismissed", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 600 });
  const open = () => page.goto(`chrome-extension://${extensionId}/popup.html`);
  await open();
  const hint = page.getByRole("region", { name: "Google Calendar" });
  await expect(hint).toBeVisible();
  await expect(
    hint.getByRole("button", { name: "Connect Google Calendar" }),
  ).toBeVisible();
  await hint.getByRole("button", { name: "Dismiss" }).click();
  await expect(hint).toHaveCount(0);
  await open();
  await expect(page.getByRole("button", { name: "Start timer" })).toBeVisible();
  await expect(hint).toHaveCount(0);
});
