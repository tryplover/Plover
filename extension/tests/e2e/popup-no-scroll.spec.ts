import { expect, shot, test } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const now = () => Date.now();

function task(id: string, title: string, steps: number, extra = {}) {
  return {
    id,
    title,
    steps: Array.from({ length: steps }, (_, index) => ({
      id: `${id}-s${index}`,
      title: `Step ${index + 1} of ${title}`,
      done: false,
    })),
    createdAt: now() - 60_000,
    doneAt: null,
    parked: null,
    lastActiveAt: now() - 60_000,
    ...extra,
  };
}

async function open(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.locator(".plover-panel > :not(svg)").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const nextFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );

async function expectNoPageScroll(page: Page, name: string) {
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  );
  await page.mouse.move(190, 300);
  await page.mouse.wheel(0, 500);
  await nextFrames(page);
  const top = await page.evaluate(() => document.scrollingElement?.scrollTop);
  expect(top).toBe(0);
  expect(height).toBeLessThanOrEqual(600);
  const clipped = await page.evaluate(() => {
    const view = document.querySelector(".plover-view");
    if (!view) return 0;
    const limit = view.getBoundingClientRect().bottom;
    const bottoms = Array.from(view.children)
      .filter((el) => !el.matches(".plover-floor, .plover-sr"))
      .map((el) => el.getBoundingClientRect().bottom);
    return Math.ceil(Math.max(0, ...bottoms) - limit);
  });
  expect(clipped).toBeLessThanOrEqual(0);
  const tooClose = await page.evaluate(() =>
    Array.from(document.querySelectorAll(".plover-card")).flatMap((card) => {
      const cardRect = card.getBoundingClientRect();
      return Array.from(
        card.querySelectorAll("button, input, label, h2, h3, p, li"),
      )
        .filter((el) => !el.closest(".plover-scroll"))
        .map((el) => [el, el.getBoundingClientRect()] as const)
        .filter(([, box]) => box.width > 0)
        .filter(
          ([, box]) =>
            Math.min(
              box.left - cardRect.left,
              cardRect.right - box.right,
              box.top - cardRect.top,
              cardRect.bottom - box.bottom,
            ) < 14,
        )
        .map(([el]) => el.textContent?.trim().slice(0, 30) ?? el.tagName);
    }),
  );
  expect(tooClose).toEqual([]);
  await shot(page, `popup-no-scroll-${name}`);
}

test("signed out popup fits the frame", async ({ context, extensionId }) => {
  const page = await context.newPage();
  await open(page, extensionId);
  await expectNoPageScroll(page, "signed-out");
});

test("idle Now with the calendar hint fits the frame", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await open(page, extensionId);
  await expect(
    page.getByRole("radiogroup", { name: "Timer mode" }),
  ).toBeVisible();
  await expect(page.locator(".plover-hint")).toBeVisible();
  await expectNoPageScroll(page, "idle");
});

for (const plan of ["free", "paid"] as const) {
  test(`idle Stopwatch mode on ${plan} fits the frame`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({
      plan: { plan, checkedAt: now() },
      tasks: [task("t1", "Fix the login bug", 0)],
    });
    const page = await context.newPage();
    await open(page, extensionId);
    await page.getByText("Stopwatch", { exact: true }).click();
    await expect(
      plan === "paid"
        ? page.getByRole("button", { name: "Start stopwatch" })
        : page.getByText("The stopwatch is part of Pro."),
    ).toBeInViewport({ ratio: 1 });
    await expectNoPageScroll(page, `stopwatch-${plan}`);
  });
}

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
  const page = await context.newPage();
  await open(page, extensionId);
  const pause = page.getByRole("button", { name: "Pause" });
  await expect(pause).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".plover-step-current")).toBeInViewport({
    ratio: 1,
  });
  await expectNoPageScroll(page, "running");
});

test("running with 5 short steps shows at least 3 fully inside the task card", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [task("t1", "Fix the login bug", 5)],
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
  const page = await context.newPage();
  await open(page, extensionId);
  const card = page.locator(".plover-card-fill");
  const done = page.getByRole("button", { name: "Mark task done" });
  await expect(done).toBeInViewport({ ratio: 1 });
  await expect(
    card.getByRole("button", { name: "Mark task done" }),
  ).toHaveCount(0);
  const cardBox = await card.boundingBox();
  if (!cardBox) throw new Error("no task card");
  for (let index = 1; index <= 3; index++) {
    const box = await page
      .getByRole("checkbox", { name: `Step ${index} of Fix the login bug` })
      .locator("xpath=ancestor::li")
      .boundingBox();
    if (!box) throw new Error(`no step ${index}`);
    expect(box.y).toBeGreaterThanOrEqual(cardBox.y);
    expect(box.y + box.height).toBeLessThanOrEqual(cardBox.y + cardBox.height);
  }
  const more = page.getByRole("button", { name: /^\d+ more steps? ↓$/ });
  await expect(more).toHaveText("2 more steps ↓");
  await expect(more).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(page, "running-5-steps");
  await more.click();
  await expect(
    page.getByRole("checkbox", { name: "Step 4 of Fix the login bug" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(more).toHaveText("1 more step ↓");
  await more.click();
  await expect(
    page.getByRole("checkbox", { name: "Step 5 of Fix the login bug" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(more).toHaveCount(0);
});

test("running with 3 steps shows no more-steps cue, with 10 it counts the rest", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const running = {
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now() + 25 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now(),
    cycleId: "c1",
  };
  await seed({ tasks: [task("t1", "Fix the login bug", 3)], ...running });
  const page = await context.newPage();
  await open(page, extensionId);
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.locator(".plover-steps-more")).toHaveCount(0);
  await seed({ tasks: [task("t1", "Fix the login bug", 10)], ...running });
  await expect(page.locator(".plover-steps-more")).toHaveText("7 more steps ↓");
});

test("tasks view scrolls its list inside the card", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const newest = now();
  await seed({
    tasks: Array.from({ length: 8 }, (_, index) =>
      task(`t${index}`, `Saved task number ${index + 1}`, 3, {
        lastActiveAt: newest - index * 1000,
      }),
    ),
  });
  const page = await context.newPage();
  await open(page, extensionId);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(page.getByText(/^Your tasks/)).toBeInViewport({ ratio: 1 });
  const last = page.getByRole("button", { name: "Start Saved task number 8" });
  await expect(last).not.toBeInViewport();
  await expectNoPageScroll(page, "tasks");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(/^Your tasks/)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(
    0,
  );
});

test("tasks view empty fits the frame", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await open(page, extensionId);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expectNoPageScroll(page, "tasks-empty");
});

test("blocking controls stay in view across a downgrade with 12 sites", async ({
  seed,
  context,
  extensionId,
  signIn,
  serviceWorker,
}) => {
  await signIn();
  const page = await context.newPage();
  await open(page, extensionId);
  await page.getByRole("tab", { name: "Blocking" }).click();
  await expect(
    page.getByRole("textbox", { name: "Add a site to block" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("switch", { name: "Focus mode" })).toBeInViewport(
    { ratio: 1 },
  );
  await expectNoPageScroll(page, "blocking-empty");

  await seed({ plan: { plan: "paid", checkedAt: now() } });
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: {
        blocklist: Array.from(
          { length: 12 },
          (_, index) => `site${index + 1}.com`,
        ),
      },
    }),
  );
  await expect(page.getByText("site12.com")).toBeAttached();
  await expect(
    page.getByRole("textbox", { name: "Add a site to block" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("switch", { name: "Focus mode" })).toBeInViewport(
    { ratio: 1 },
  );
  await expectNoPageScroll(page, "blocking-12");

  await seed({ plan: { plan: "free", checkedAt: now() } });
  await expect(
    page.getByRole("button", { name: /Upgrade to Plover Pro/ }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("textbox", { name: "Add a site to block" }),
  ).toHaveCount(0);
  await expect(page.getByText("(not blocked on the free plan)")).toHaveCount(9);
  await expect(
    page.getByRole("button", { name: "Remove site12.com" }),
  ).toBeAttached();
  await expectNoPageScroll(page, "blocking-12-downgrade");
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
  const page = await context.newPage();
  await open(page, extensionId);
  const heading = page.getByRole("heading", {
    name: "Which step did you finish?",
  });
  const none = page.getByRole("button", { name: "None yet" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(none).toBeInViewport({ ratio: 1 });
  const [card, noneBox] = await Promise.all([
    page.locator(".plover-card-fill").boundingBox(),
    none.boundingBox(),
  ]);
  if (!card || !noneBox) throw new Error("no bounding box");
  expect(noneBox.y + noneBox.height).toBeLessThanOrEqual(card.y + card.height);
  await expect(page.getByRole("button", { name: "Start" })).toBeInViewport({
    ratio: 1,
  });
  await expectNoPageScroll(page, "checkin-waiting");
});

for (const plan of ["free", "paid"] as const) {
  test(`idle timer card with a picked task on ${plan} fits the frame`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({
      plan: { plan, checkedAt: now() },
      tasks: [task("t1", "Fix the login bug", 2)],
      activeTaskId: "t1",
    });
    const page = await context.newPage();
    await open(page, extensionId);
    await expect(page.getByText("Working on: Fix the login bug")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start timer" }),
    ).toBeInViewport({ ratio: 1 });
    await expectNoPageScroll(page, `timer-active-${plan}`);
  });
}

for (const count of [0, 8]) {
  test(`Tasks with the task form open and ${count} saved tasks fits the frame`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({
      tasks: Array.from({ length: count }, (_, index) =>
        task(`t${index}`, `Saved task ${index + 1}`, 1),
      ),
    });
    const page = await context.newPage();
    await open(page, extensionId);
    await page.getByRole("tab", { name: "Tasks" }).click();
    await page.getByRole("button", { name: /^Add (a|my own) task$/ }).click();
    await expect(
      page.getByRole("textbox", { name: "What are you working on?" }),
    ).toBeFocused();
    await expectNoPageScroll(page, `tasks-form-${count}`);
  });
}

test("Insights with older history on Free fits the frame", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const session = (id: string, daysAgo: number) => {
    const endedAt = now() - daysAgo * 86_400_000 - 1000;
    return {
      id,
      taskId: null,
      phase: "work",
      startedAt: endedAt - 25 * 60_000,
      endedAt,
      completed: true,
      cycleId: id,
      pausedMs: 0,
      taskTitle: null,
    };
  };
  await seed({
    plan: { plan: "free", checkedAt: now() },
    sessions: [session("a", 0), session("b", 2), session("c", 30)],
  });
  const page = await context.newPage();
  await open(page, extensionId);
  await page.getByRole("tab", { name: "Insights" }).click();
  await expect(
    page.getByRole("button", { name: "See full history" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(page, "insights-free");
});

const calendarEvent = (minutesAhead: number) => ({
  id: "ev1",
  title: "Team standup with the whole design group",
  start: now() + minutesAhead * 60_000,
  end: now() + (minutesAhead + 30) * 60_000,
  allDay: false,
});

const TRIAL = {
  plan: "paid",
  checkedAt: now(),
  trialEndsAt: now() + 5 * 86_400_000,
};

for (const plan of ["free", "paid"] as const) {
  test(`timer card with the calendar conflict offer open on ${plan} fits the frame`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({
      plan: { plan, checkedAt: now() },
      tasks: [task("t1", "Fix the login bug", 2)],
      activeTaskId: "t1",
      calendarConnected: true,
      calendar: { events: [calendarEvent(10)], fetchedAt: now() },
    });
    const page = await context.newPage();
    await open(page, extensionId);
    await page.getByRole("button", { name: "Start timer" }).click();
    await expect(
      page.locator(".plover-timer-start .plover-conflict"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start timer" }),
    ).toBeInViewport({ ratio: 1 });
    await expectNoPageScroll(page, `conflict-offer-${plan}`);
  });
}

test("Pro stepper with the trial line and the next calendar event fits the frame", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    plan: TRIAL,
    tasks: [task("t1", "Fix the login bug", 2)],
    activeTaskId: "t1",
    calendarConnected: true,
    calendar: { events: [calendarEvent(45)], fetchedAt: now() },
    siteBannerDismissedUntil: 0,
  });
  const page = await context.newPage();
  await open(page, extensionId);
  await expect(page.locator(".plover-length-custom")).toBeVisible();
  await expect(page.getByText("Team standup")).toBeVisible();
  await expect(page.getByText(/trial/i).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start timer" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(page, "timer-trial-calendar-banner");
});

const QUIET = {
  checkInPending: false,
  checkInTaskId: null as string | null,
  nudgeText: null as string | null,
  nudgeUntil: 0,
  celebrateUntil: 0,
  extendOffer: false,
  awaitingStart: false,
};

test("the idle bird stays the same size after a task is done and during a reminder", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const page = await context.newPage();
  await open(page, extensionId);
  const bird = page.locator(".plover-panel-bird");
  await expect(bird).toBeVisible();
  const size = await bird.boundingBox();
  const later = now() + 600_000;
  for (const [name, transient] of [
    ["done", { ...QUIET, celebrateUntil: later }],
    ["nudge", { ...QUIET, nudgeText: "Still on track?", nudgeUntil: later }],
  ] as const) {
    await seed({ transient });
    await expect(page.locator(".plover-panel")).toHaveAttribute(
      "data-buddy",
      /celebrating|nudging/,
    );
    expect(await bird.boundingBox()).toEqual(size);
    await expectNoPageScroll(page, `idle-bird-${name}`);
  }
});

test("a long check-in on the idle view keeps None yet and Start timer in view", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [task("t1", "Thesis", 9)],
    transient: { ...QUIET, checkInPending: true, checkInTaskId: "t1" },
  });
  const page = await context.newPage();
  await open(page, extensionId);
  for (const name of ["None yet", "Start timer"])
    await expect(page.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  for (const name of [/^Step 1 of/, /^Step 2 of/])
    await expect(page.getByRole("button", { name })).toBeInViewport({
      ratio: 0.9,
    });
  await expectNoPageScroll(page, "idle-check-in-long");
});

async function withoutSiteAccess(page: Page) {
  await page.addInitScript(() => {
    chrome.permissions.contains = () => Promise.resolve(false);
  });
}

test("a check-in keeps its steps in view when the site-access banner is due", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const page = await context.newPage();
  await withoutSiteAccess(page);
  await open(page, extensionId);
  const banner = page.getByRole("region", { name: "Show Plover" });
  await expect(banner).toBeVisible();
  await seed({
    tasks: [task("t1", "Thesis", 4)],
    transient: { ...QUIET, checkInPending: true, checkInTaskId: "t1" },
  });
  await expect(banner).toBeHidden();
  for (const name of [/^Step 1 of/, /^Step 2 of/, "None yet", "Start timer"])
    await expect(page.getByRole("button", { name })).toBeInViewport({
      ratio: 0.9,
    });
  await expectNoPageScroll(page, "idle-check-in-banner");
  await seed({ transient: QUIET });
  await expect(banner).toBeVisible();
});

test("a reminder with the site-access banner keeps Start timer in view", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    transient: {
      ...QUIET,
      nudgeText: "Still on track?",
      nudgeUntil: now() + 600_000,
    },
  });
  const page = await context.newPage();
  await withoutSiteAccess(page);
  await open(page, extensionId);
  await expect(page.getByRole("region", { name: "Show Plover" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start timer" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(page, "idle-reminder-banner");
});

const ESSAY_PROMPT =
  "Write a 1,500 word essay that compares how two novels from the course show memory and loss, using at least three secondary sources, and explain which narrator you trust more and why, with page references for every quotation in the final draft.";
const UNBROKEN = "a".repeat(200);

const working = () => ({
  phase: "work",
  phaseEndsAt: now() + 25 * 60_000,
  blocksCompleted: 0,
  pausedAt: null,
});

const shortSteps = (titles: string[]) =>
  titles.map((title, index) => ({ id: `s${index}`, title, done: false }));

async function expectInside(inner: Locator, outer: Locator) {
  const [box, frame] = [await inner.boundingBox(), await outer.boundingBox()];
  if (!box || !frame) throw new Error("not drawn");
  expect(box.x).toBeGreaterThanOrEqual(frame.x);
  expect(box.y).toBeGreaterThanOrEqual(frame.y);
  expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
  expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height);
}

test("a pasted essay prompt leaves the steps in view while running", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [
      {
        ...task("t1", ESSAY_PROMPT, 0),
        steps: shortSteps(["Outline", "Draft", "Cite", "Edit"]),
      },
    ],
    activeTaskId: "t1",
    timer: working(),
    phaseStartedAt: now(),
  });
  const page = await context.newPage();
  await open(page, extensionId);
  const card = page.locator(".plover-card-fill");
  for (const name of ["Outline", "Draft"])
    await expectInside(
      page.getByRole("checkbox", { name }).locator("xpath=ancestor::li"),
      card,
    );
  await expect(
    page.getByRole("heading", { name: ESSAY_PROMPT }),
  ).toHaveAttribute("title", ESSAY_PROMPT);
  await expectNoPageScroll(page, "running-long-title");
});

test("a pasted essay prompt leaves the check-in choices in view", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [
      {
        ...task("t1", ESSAY_PROMPT, 0),
        steps: shortSteps(["Outline", "Draft", "Cite", "Edit"]),
      },
    ],
    transient: { ...QUIET, checkInPending: true, checkInTaskId: "t1" },
  });
  const page = await context.newPage();
  await open(page, extensionId);
  for (const name of ["Outline", "Draft", "None yet"])
    await expect(page.getByRole("button", { name })).toBeInViewport({
      ratio: 0.9,
    });
  await expect(page.getByText(ESSAY_PROMPT)).toHaveAttribute(
    "title",
    ESSAY_PROMPT,
  );
  await expectNoPageScroll(page, "idle-check-in-long-title");
});

test("a 200-letter word wraps in the title and the steps", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [
      {
        ...task("t1", UNBROKEN, 0),
        steps: shortSteps([UNBROKEN, "Draft"]),
      },
    ],
    activeTaskId: "t1",
    timer: working(),
    phaseStartedAt: now(),
  });
  const page = await context.newPage();
  await open(page, extensionId);
  const card = page.locator(".plover-card-fill");
  await expectInside(page.getByRole("heading", { name: UNBROKEN }), card);
  await expectInside(page.locator(".plover-now"), card);
  await expectNoPageScroll(page, "running-unbroken-title");
});

test("a long stopwatch task title stays on two lines", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    plan: { plan: "paid", checkedAt: now(), trialEndsAt: null },
    stopwatch: {
      startedAt: now(),
      pausedAt: null,
      pausedMs: 0,
      taskId: "t1",
      taskTitle: ESSAY_PROMPT,
    },
  });
  const page = await context.newPage();
  await open(page, extensionId);
  const title = page.getByText(ESSAY_PROMPT);
  await expect(title).toHaveAttribute("title", ESSAY_PROMPT);
  expect((await title.boundingBox())?.height).toBeLessThan(50);
  await expectNoPageScroll(page, "stopwatch-long-title");
});

for (const [name, message] of [
  ["one line", "Wrong email or password."],
  [
    "wrapping",
    "We could not reach the sign-in service just now. Check your internet connection, wait a minute, and then try to sign in again.",
  ],
] as const)
  test(`signed out popup keeps the website link with a ${name} error`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    await page.addInitScript((error) => {
      const send = chrome.runtime.sendMessage.bind(chrome.runtime);
      Object.assign(chrome.runtime, {
        sendMessage: (command: { type: string }) =>
          command.type === "auth/password"
            ? Promise.resolve({ ok: false, error })
            : send(command),
      });
    }, message);
    await open(page, extensionId);
    await page.getByRole("textbox", { name: "Email" }).fill("maya@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong-password");
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await expect(page.getByRole("alert")).toHaveText(message);
    const link = page.getByText("Continue on tryplover.com");
    await expect(link).toBeInViewport({ ratio: 1 });
    expect(
      await link.evaluate((el) => el.getBoundingClientRect().bottom),
    ).toBeLessThanOrEqual(592);
    await expectNoPageScroll(page, `signed-out-error-${name.split(" ")[0]}`);
  });
