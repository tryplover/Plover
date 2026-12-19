import { expect, shot, test } from "./fixtures";

test("focus toggle: conflict offer scrolls into view and takes focus", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  const titles = ["Fix the login bug", "Clean up the inbox", "Draft the plan"];
  await seed({
    calendarConnected: true,
    calendar: {
      fetchedAt: now,
      events: [
        {
          id: "e1",
          title: "Team sync",
          start: now + 15 * 60_000,
          end: now + 45 * 60_000,
          allDay: false,
        },
      ],
    },
    tasks: titles.map((title, index) => ({
      id: `t${index}`,
      title,
      steps: [
        { id: `s${index}a`, title: "First step", done: false },
        { id: `s${index}b`, title: "Second step", done: false },
      ],
      createdAt: now - (index + 1) * 60_000,
      doneAt: null,
    })),
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("switch", { name: "Focus mode" }).click();
  const shorten = page.getByRole("button", { name: /^Shorten to \d+ min$/ });
  await expect(shorten).toBeFocused();
  await expect(
    page.getByRole("alert", { name: "Calendar conflict with Team sync" }),
  ).toBeVisible();
  const box = await shorten.boundingBox();
  const vh = page.viewportSize()?.height ?? 0;
  if (!box) throw new Error("no bounding box");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(vh);
  const view = await page.evaluate(() => {
    const el = document.querySelector(".plover-view");
    if (!el) return null;
    const bottom = el.getBoundingClientRect().bottom;
    const overflow = Array.from(el.children)
      .filter((child) => !child.matches(".plover-floor, .plover-sr"))
      .map((child) => child.getBoundingClientRect().bottom - bottom);
    return { scrollTop: el.scrollTop, overflow: Math.max(0, ...overflow) };
  });
  expect(view).toEqual({ scrollTop: 0, overflow: 0 });
  await shot(page, "focus-conflict");
});
