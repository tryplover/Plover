import type { Page } from "@playwright/test";
import { expect, playerBox, shot, test } from "./fixtures";

const WIDTH = 1280;
const HEIGHT = 760;
const player = playerBox(WIDTH, HEIGHT, { mode: "running" });

// The strip along the player's top edge: only a hopping face covers it.
function topEdge(page: Page) {
  return page.screenshot({
    clip: { x: player.left, y: player.top - 8, width: 44, height: 10 },
  });
}

test("Plover celebrates when a task is finished, not on every step", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Write the intro",
        steps: [
          { id: "s1", title: "Outline", done: false },
          { id: "s2", title: "Draft", done: false },
        ],
        createdAt: now,
        doneAt: null,
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now + 18 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now,
    cycleId: "c1",
  });
  const page = await context.newPage();
  // Without a celebration the idle bird would pick Peek, never Swoop by luck.
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await page.mouse.click(player.expand.x, player.expand.y);
  const panel = page.locator('iframe[src*="panel.html"]').contentFrame();
  const frame = panel.locator(".plover-panel");
  const peeking = panel.locator(".plover-peek .plover-buddy");
  await expect(peeking).toBeVisible();
  await page.mouse.move(10, 10);
  await page.waitForTimeout(500);
  const atRest = await topEdge(page);

  const outline = panel.getByRole("checkbox", { name: "Outline" });
  await outline.click();
  await expect(outline).toBeChecked();
  await expect(frame).toHaveAttribute("data-buddy", "working");
  expect((await topEdge(page)).equals(atRest)).toBe(true);

  await panel.getByRole("checkbox", { name: "Draft" }).click();
  await Promise.all([
    expect(peeking).toHaveCSS("animation-name", "plover-pop-up"),
    expect
      .poll(async () => (await topEdge(page)).equals(atRest), {
        intervals: [50],
      })
      .toBe(false),
  ]);
  await shot(page, "celebrate-last-step");
  await expect(frame).toHaveAttribute("data-buddy", "working");

  await panel.getByRole("button", { name: "Mark task done" }).click();
  const bird = panel.locator(".plover-panel-bird img");
  await expect(bird).toHaveAttribute("src", /swoop\.webp/);
  await shot(page, "celebrate-done");
  await expect(bird).toHaveAttribute("src", /idle\.webp/, { timeout: 8000 });
});
