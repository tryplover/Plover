import type { Locator, Page } from "@playwright/test";
import { expect, playerBox, shot, test } from "./fixtures";

const freePlan = () => ({ plan: "free", checkedAt: Date.now() });

const STEPS = [
  "Outline three points",
  "Draft the hook",
  "Write the thesis sentence",
  "Find two sources",
  "Polish the ending",
];

const task = () => ({
  id: "t1",
  title: "Write the intro of my history essay",
  steps: STEPS.map((title, index) => ({ id: `s${index}`, title, done: false })),
  createdAt: Date.now() - 60_000,
  doneAt: null,
  parked: null,
  lastActiveAt: Date.now() - 60_000,
});

async function openPopup(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator(".plover-panel > :not(svg)").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const lineCount = (text: Locator) =>
  text.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set(
      Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
    ).size;
  });

const hitArea = (target: Locator) =>
  target.evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const centreX = left + width / 2;
    const centreY = top + height / 2;
    const hits = (at: (offset: number) => [number, number]) =>
      Array.from({ length: 121 }, (_, index) => at(index - 60)).filter(
        ([left, top]) => el.contains(document.elementFromPoint(left, top)),
      ).length;
    return {
      width: hits((offset) => [centreX + offset, centreY]),
      height: hits((offset) => [centreX, centreY + offset]),
    };
  });

async function expectFullTarget(target: Locator) {
  const { width, height } = await hitArea(target);
  expect(width).toBeGreaterThanOrEqual(44);
  expect(height).toBeGreaterThanOrEqual(44);
}

async function expectQuiet(link: Locator, note: Locator) {
  await expect(link).toHaveCSS("font-size", "12px");
  for (const property of ["font-size", "font-weight", "color"]) {
    const value = await note.evaluate(
      (el, name) => getComputedStyle(el).getPropertyValue(name),
      property,
    );
    await expect(link).toHaveCSS(property, value);
  }
}

test("the custom length note is one line with a small Upgrade link", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: freePlan() });
  const page = await context.newPage();
  await openPopup(page, extensionId);
  expect(await lineCount(page.getByText("Custom lengths with Pro."))).toBe(1);

  const upgrade = page.getByRole("button", { name: /Upgrade to Plover Pro/ });
  await expect(upgrade).toHaveCSS("border-top-width", "0px");
  await expectQuiet(upgrade, page.getByText("Custom lengths with Pro."));
  await expect(upgrade).toHaveCSS("text-decoration-line", "none");
  await expectFullTarget(upgrade);
  await upgrade.hover();
  await expect(upgrade).toHaveCSS("text-decoration-line", "underline");
  await shot(page, "popup-upgrade-link");
  const opened = context.waitForEvent("page");
  await upgrade.click();
  expect((await opened).url()).toContain("tryplover.com/pricing");
});

test("the in-page panel keeps its notes on one line", async ({
  context,
  signIn,
  seed,
  testPage,
}) => {
  await signIn();
  await seed({ plan: freePlan() });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(testPage);
  await expect(page.locator("plover-buddy")).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  const { x: faceX, y: faceY } = playerBox(1280, 900).face;
  await page.mouse.click(faceX, faceY);
  const frame = page.locator('iframe[src*="panel.html"]').contentFrame();
  for (const text of ["Custom lengths with Pro.", "Connect Google Calendar"])
    expect(await lineCount(frame.getByText(text))).toBe(1);
  await shot(page, "panel-upgrade-link");
});

test("a long step list ends on a whole row", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    plan: freePlan(),
    tasks: [task()],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: Date.now() + 18 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: Date.now() - 7 * 60_000,
    cycleId: "c1",
  });
  const page = await context.newPage();
  await openPopup(page, extensionId);
  const more = page.getByRole("button", { name: /more steps? ↓$/ });
  await expect(more).toBeVisible();
  const cutRows = () =>
    page.locator(".plover-steps-active").evaluate((list) => {
      const box = list.getBoundingClientRect();
      const clip = /inset\(0px 0px ([\d.]+)px/.exec(
        getComputedStyle(list).clipPath,
      );
      const bottom = box.bottom - Number(clip?.[1] ?? 0);
      return Array.from(list.children).filter((row) => {
        const { top, bottom: end } = row.getBoundingClientRect();
        const crosses = (edge: number) => top < edge - 2 && end > edge + 2;
        return crosses(box.top) || crosses(bottom);
      }).length;
    });
  await expectFullTarget(page.getByRole("button", { name: "Edit task" }));
  await expect.poll(cutRows).toBe(0);
  await expectFullTarget(more);
  await shot(page, "popup-steps-whole-rows");
  await page.getByRole("checkbox", { name: "Draft the hook" }).focus();
  await page.keyboard.press("Tab");
  const third = page.getByRole("checkbox", { name: STEPS[2] });
  await expect(third).toBeFocused();
  await expect(third).toBeInViewport({ ratio: 0.9 });
  await more.click();
  await expect(page.getByRole("checkbox", { name: STEPS[3] })).toBeInViewport({
    ratio: 0.9,
  });
  await expect.poll(cutRows).toBe(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`the saved time in Tasks is easy to read (${scheme})`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({ tasks: [task()] });
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: scheme });
    await openPopup(page, extensionId);
    await page.getByRole("tab", { name: "Tasks" }).click();
    const contrast = await page
      .locator(".plover-saved-time")
      .evaluate((chip) => {
        const canvas = document.createElement("canvas").getContext("2d");
        const card = chip.closest(".plover-card");
        if (!canvas || !card) throw new Error("no chip");
        const luminance = (colors: string[]) => {
          for (const color of colors) {
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
          }
          const [red = 0, green = 0, blue = 0] = Array.from(
            canvas.getImageData(0, 0, 1, 1).data,
            (channel) => {
              const value = channel / 255;
              return value <= 0.04045
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4;
            },
          );
          return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        };
        const style = getComputedStyle(chip);
        const [low = 0, high = 0] = [
          luminance([
            getComputedStyle(card).backgroundColor,
            style.backgroundColor,
          ]),
          luminance([style.color]),
        ].sort((first, second) => first - second);
        return (high + 0.05) / (low + 0.05);
      });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    await shot(page, `popup-saved-time-${scheme}`);
  });
}

test("small controls can be hit across 44 px", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: { plan: "paid", checkedAt: Date.now() } });
  const page = await context.newPage();
  await openPopup(page, extensionId);
  for (const name of [
    "Settings",
    "Decrease block length",
    "Increase block length",
    "Connect Google Calendar",
  ])
    await expectFullTarget(page.getByRole("button", { name }));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`chrome-extension://${extensionId}/options.html#plan`);
  const links = page.locator("#plan .plan-features a");
  await expect(links.first()).toBeVisible();
  for (const link of await links.all()) {
    await link.scrollIntoViewIfNeeded();
    expect((await hitArea(link)).height).toBeGreaterThanOrEqual(43);
  }
});

test("signing in: small links have full targets and nothing is cut off", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await openPopup(page, extensionId);
  await expectFullTarget(
    page.getByRole("button", { name: "Forgot password?" }),
  );
  await expect(
    page.getByRole("button", { name: "Continue on tryplover.com" }),
  ).toBeInViewport({ ratio: 1 });
  await shot(page, "popup-sign-in");
});

test("a step taller than the list opens at its start and More reaches the end", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  const long = "Compare both sources and note where they disagree. ".repeat(5);
  await signIn();
  await seed({
    plan: freePlan(),
    tasks: [
      {
        ...task(),
        steps: ["Outline", long, "Last step"].map((title, index) => ({
          id: `s${index}`,
          title,
          done: index === 0,
        })),
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: Date.now() + 18 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: Date.now() - 7 * 60_000,
    cycleId: "c1",
  });
  const page = await context.newPage();
  await openPopup(page, extensionId);
  await expect(page.locator(".plover-step-current input")).toBeInViewport({
    ratio: 1,
  });
  const more = page.getByRole("button", { name: /more steps? ↓$/ });
  for (let presses = 0; presses < 8 && (await more.isVisible()); presses++) {
    await more.click();
    await page.waitForTimeout(100);
  }
  await expect(more).toBeHidden();
  await expect(page.getByText("Last step")).toBeInViewport({ ratio: 0.9 });
});
