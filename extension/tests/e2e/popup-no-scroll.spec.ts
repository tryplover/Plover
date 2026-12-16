import { expect, shot, test } from "./fixtures";
import type { Page } from "@playwright/test";

const now = () => Date.now();

function task(id: string, title: string, steps: number, extra = {}) {
  return {
    id,
    title,
    steps: Array.from({ length: steps }, (_, i) => ({
      id: `${id}-s${i}`,
      title: `Step ${i + 1} of ${title}`,
      done: false,
    })),
    createdAt: now() - 60_000,
    doneAt: null,
    parked: null,
    lastActiveAt: now() - 60_000,
    ...extra,
  };
}

async function open(p: Page, extensionId: string) {
  await p.setViewportSize({ width: 380, height: 600 });
  await p.goto(`chrome-extension://${extensionId}/popup.html`);
  await p.waitForTimeout(500);
}

async function expectNoPageScroll(p: Page, name: string) {
  const height = await p.evaluate(() => document.documentElement.scrollHeight);
  await p.mouse.move(190, 300);
  await p.mouse.wheel(0, 500);
  await p.waitForTimeout(100);
  const top = await p.evaluate(() => document.scrollingElement?.scrollTop);
  expect(top).toBe(0);
  expect(height).toBeLessThanOrEqual(600);
  const clipped = await p.evaluate(() => {
    const view = document.querySelector(".plover-view");
    if (!view) return 0;
    const limit = view.getBoundingClientRect().bottom;
    const bottoms = Array.from(view.children)
      .filter((el) => !el.matches(".plover-floor, .plover-sr"))
      .map((el) => el.getBoundingClientRect().bottom);
    return Math.ceil(Math.max(0, ...bottoms) - limit);
  });
  expect(clipped).toBeLessThanOrEqual(0);
  const tooClose = await p.evaluate(() =>
    Array.from(document.querySelectorAll(".plover-card")).flatMap((card) => {
      const c = card.getBoundingClientRect();
      return Array.from(
        card.querySelectorAll("button, input, label, h2, h3, p, li"),
      )
        .filter((el) => !el.closest(".plover-scroll"))
        .map((el) => [el, el.getBoundingClientRect()] as const)
        .filter(([, e]) => e.width > 0)
        .filter(
          ([, e]) =>
            Math.min(
              e.left - c.left,
              c.right - e.right,
              e.top - c.top,
              c.bottom - e.bottom,
            ) < 14,
        )
        .map(([el]) => el.textContent?.trim().slice(0, 30) ?? el.tagName);
    }),
  );
  expect(tooClose).toEqual([]);
  await shot(p, `popup-no-scroll-${name}`);
}

test("signed out popup fits the frame", async ({ context, extensionId }) => {
  const p = await context.newPage();
  await open(p, extensionId);
  await expectNoPageScroll(p, "signed-out");
});

test("idle Now with the calendar hint fits the frame", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const p = await context.newPage();
  await open(p, extensionId);
  await expect(p.getByText("Ready when you are.")).toBeVisible();
  await expect(p.locator(".plover-hint")).toBeVisible();
  await expectNoPageScroll(p, "idle");
});

test("running with 8 steps keeps Pause and the NOW step in view", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [task("t1", "Fix the login bug", 8)],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now() + 25 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now(),
    cycleId: "c1",
  });
  const p = await context.newPage();
  await open(p, extensionId);
  const pause = p.getByRole("button", { name: "Pause" });
  await expect(pause).toBeInViewport({ ratio: 1 });
  await expect(p.locator(".plover-step-current")).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(p, "running");
});

test("tasks view scrolls its list inside the card", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: Array.from({ length: 8 }, (_, i) =>
      task(`t${i}`, `Saved task number ${i + 1}`, 3),
    ),
  });
  const p = await context.newPage();
  await open(p, extensionId);
  await p.getByRole("tab", { name: "Tasks" }).click();
  await expect(p.getByText(/^Your tasks/)).toBeInViewport({ ratio: 1 });
  const last = p.getByRole("button", { name: "Resume Saved task number 8" });
  await expect(last).not.toBeInViewport();
  await expectNoPageScroll(p, "tasks");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(p.getByText(/^Your tasks/)).toBeInViewport({ ratio: 1 });
  expect(await p.evaluate(() => document.scrollingElement?.scrollTop)).toBe(0);
});

test("tasks view empty fits the frame", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const p = await context.newPage();
  await open(p, extensionId);
  await p.getByRole("tab", { name: "Tasks" }).click();
  await expectNoPageScroll(p, "tasks-empty");
});

test("blocking controls stay in view across a downgrade with 12 sites", async ({
  seed,
  context,
  extensionId,
  signIn,
  serviceWorker,
}) => {
  await signIn();
  const p = await context.newPage();
  await open(p, extensionId);
  await p.getByRole("tab", { name: "Blocking" }).click();
  await expect(
    p.getByRole("textbox", { name: "Add a site to block" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    p.getByRole("switch", { name: "Block sites now" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(p, "blocking-empty");

  await seed({ plan: { plan: "paid", checkedAt: now() } });
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: {
        blocklist: Array.from({ length: 12 }, (_, i) => `site${i + 1}.com`),
      },
    }),
  );
  await expect(p.getByText("site12.com")).toBeAttached();
  await expect(
    p.getByRole("textbox", { name: "Add a site to block" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    p.getByRole("switch", { name: "Block sites now" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(p, "blocking-12");

  await seed({ plan: { plan: "free", checkedAt: now() } });
  await expect(
    p.getByRole("button", { name: /Upgrade to Plover Pro/ }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    p.getByRole("textbox", { name: "Add a site to block" }),
  ).toHaveCount(0);
  await expect(p.getByText("(not blocked on the free plan)")).toHaveCount(9);
  await expect(
    p.getByRole("button", { name: "Remove site12.com" }),
  ).toBeAttached();
  await expectNoPageScroll(p, "blocking-12-downgrade");
});

test("check-in while the timer waits keeps its steps inside the card", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [task("t1", "Fix the login bug", 6)],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now() + 25 * 60_000,
      blocksCompleted: 1,
      pausedAt: now(),
    },
    phaseStartedAt: now(),
    cycleId: "c1",
    transient: {
      checkInPending: true,
      checkInTaskId: "t1",
      nudgeText: null,
      nudgeUntil: 0,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: true,
    },
  });
  const p = await context.newPage();
  await open(p, extensionId);
  const heading = p.getByRole("heading", {
    name: "Which step did you finish?",
  });
  const none = p.getByRole("button", { name: "None yet" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(none).toBeInViewport({ ratio: 1 });
  const [card, noneBox] = await Promise.all([
    p.locator(".plover-card-fill").boundingBox(),
    none.boundingBox(),
  ]);
  if (!card || !noneBox) throw new Error("no bounding box");
  expect(noneBox.y + noneBox.height).toBeLessThanOrEqual(card.y + card.height);
  await expect(p.getByRole("button", { name: "Start" })).toBeInViewport({
    ratio: 1,
  });
  await expectNoPageScroll(p, "checkin-waiting");
});
