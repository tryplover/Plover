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
  const p = await context.newPage();
  await p.setViewportSize({ width: 360, height: 600 });
  await p.goto(`chrome-extension://${extensionId}/popup.html`);
  const buddy = p.locator(".plover-buddy");
  await expect(buddy.locator("img")).toBeVisible();
  await expect(buddy.locator("img")).toHaveAttribute(
    "src",
    /\/bird-still\.png$/,
  );
  await expect(p.locator(".plover-buddy canvas")).toHaveCount(0);
});
