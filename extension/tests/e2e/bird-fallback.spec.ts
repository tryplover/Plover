import { expect, test } from "./fixtures";

test("bird: falls back to a still image without WebGL", async ({
  context,
  extensionId,
  signIn,
}) => {
  await context.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  const buddy = page.locator(".plover-buddy");
  await expect(buddy.locator("img")).toBeVisible();
  await expect(buddy.locator("img")).toHaveAttribute(
    "src",
    /\/bird-still\.png$/,
  );
  await expect(page.locator(".plover-buddy canvas")).toHaveCount(0);
});
