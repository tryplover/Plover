import { expect, shot, test } from "./fixtures";

test("popup: with 3 open tasks every control fits Chrome's 600px popup", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: ["Fix the login bug", "Read chapter 4", "Prepare slides"].map(
      (title, i) => ({
        id: `t${i}`,
        title,
        steps: [
          { id: `s${i}a`, title: "First step", done: false },
          { id: `s${i}b`, title: "Second step", done: false },
        ],
        createdAt: now - 60_000 * (i + 1),
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000 * (i + 1),
      }),
    ),
  });
  const p = await context.newPage();
  await p.setViewportSize({ width: 360, height: 600 });
  await p.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(p.getByText("Fix the login bug")).toBeVisible();
  await shot(p, "popup-idle-3-tasks");
  await expect(p.locator(".plover-buddy-compact")).toBeVisible();
  // Only the task list may run past the fold; every control sits above it.
  for (const control of [
    p.getByRole("button", { name: "Settings" }),
    p.getByLabel("Focus mode"),
    p.getByLabel("Block sites now"),
    p.getByText("Your tasks"),
  ]) {
    const box = await control.boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(600);
  }
});
