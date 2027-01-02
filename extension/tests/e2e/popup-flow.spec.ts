import { expect, shot, test } from "./fixtures";
import type { BrowserContext, Page } from "@playwright/test";

async function openTaskForm(page: Page) {
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: /^Add (a|my own) task$/ }).click();
  const input = page.getByRole("textbox", { name: "What are you working on?" });
  await expect(input).toBeFocused();
  return input;
}

async function openStepEditor(page: Page, signIn: () => Promise<void>) {
  await page.getByRole("button", { name: "Add steps" }).click();
  await expect(page.locator('input[aria-label="Step 1"]')).toBeAttached();
  await signIn();
  await expect(page.getByRole("textbox", { name: "Step 1" })).toBeVisible();
}

test("popup: start, pause, skip, mark done, undo", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const title = "Write the intro of my history essay";
  const page = await context.newPage();
  await page.setViewportSize({ width: 420, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole("status")).toHaveCount(1);
  const input = await openTaskForm(page);
  await input.pressSequentially(title);
  await openStepEditor(page, signIn);
  await page
    .getByRole("textbox", { name: "Step 1" })
    .fill("Outline three points");
  await page.getByRole("button", { name: "Add step" }).click();
  await page
    .locator('input[aria-label^="Step "]')
    .last()
    .fill("Draft the hook");
  await expect(
    page.getByRole("button", { name: "Move step 2 up" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete step 2: Draft the hook" }),
  ).toBeVisible();
  await shot(page, "popup-1-steps");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(
    page.locator(".plover-phase").filter({ hasText: /^Focus$/ }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Timer" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
  await expect(page.getByRole("status").first()).toHaveText(
    "Focus block started",
  );
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await shot(page, "popup-2-running");

  await page.getByRole("button", { name: "Pause" }).click();
  await expect(
    page.getByRole("button", { name: "Resume" }).first(),
  ).toBeVisible();
  await expect(page.locator(".plover-phase")).toHaveText("Paused");
  await shot(page, "popup-8-timer-paused");
  await page.getByRole("button", { name: "Resume" }).first().click();
  await page.waitForTimeout(1100);
  await page.getByRole("button", { name: "Skip to break" }).click();
  await expect(page.getByText("Break", { exact: true })).toBeVisible();
  await shot(page, "popup-3-break");
  await page.getByRole("button", { name: "Skip break" }).click();

  await page.getByRole("button", { name: "Mark task done" }).click();
  await expect(
    page.locator(".plover-toast").getByText(`Done: “${title}”`),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Undo" }).first(),
  ).toBeVisible();
  await shot(page, "popup-4-done");

  const local = await serviceWorker.evaluate(() =>
    chrome.storage.local.get(["sessions", "tasks"]),
  );
  const sessions = local.sessions as {
    phase: string;
    completed: boolean;
  }[];
  expect(
    sessions.some((session) => session.phase === "work" && !session.completed),
  ).toBe(true);
  const tasks = local.tasks as { doneAt: number | null }[];
  expect(tasks.some((task) => task.doneAt)).toBe(true);

  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(page.getByText("Your tasks")).toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Resume ${title}` }),
  ).toBeFocused();
  await expect(page.locator(".plover-sr")).toHaveText(`Restored “${title}”.`);
});

test("popup: add to list without starting", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const title = "Plan the science fair project";
  const page = await context.newPage();
  await page.setViewportSize({ width: 420, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await (await openTaskForm(page)).pressSequentially(title);
  await openStepEditor(page, signIn);
  await page.getByRole("textbox", { name: "Step 1" }).fill("Pick a topic");
  await page.getByRole("button", { name: "Add step" }).click();
  await page
    .locator('input[aria-label^="Step "]')
    .last()
    .fill("List materials");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(
    page.getByRole("textbox", { name: "What are you working on?" }),
  ).toHaveValue("");
  await expect(page.getByText("Your tasks")).toBeVisible();
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(
    page.locator(".plover-phase").filter({ hasText: /^Focus$/ }),
  ).toHaveCount(0);

  const local = await serviceWorker.evaluate(() =>
    chrome.storage.local.get(["tasks", "activeTaskId", "timer"]),
  );
  const tasks = local.tasks as {
    title: string;
    doneAt: number | null;
    parked?: unknown;
  }[];
  const saved = tasks.find((task) => task.title === title);
  expect(saved?.doneAt).toBeNull();
  expect(saved?.parked).toBeUndefined();
  expect(local.activeTaskId ?? null).toBeNull();
  expect((local.timer as { phase: string }).phase).toBe("idle");
});

test("popup: repeated Undo of the same task is announced each time", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Plan the science fair project",
        steps: [],
        createdAt: now - 60_000,
        doneAt: null,
        parked: null,
        lastActiveAt: now - 60_000,
      },
    ],
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 420, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(page.getByText("Your tasks")).toBeVisible();
  const status = page.locator(".plover-sr");
  const message = "Restored “Plan the science fair project”.";
  await page.evaluate(() => {
    const win = window as unknown as { seen: string[] };
    win.seen = [];
    new MutationObserver(() =>
      win.seen.push(document.querySelector(".plover-sr")?.textContent ?? ""),
    ).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    await page
      .getByRole("button", {
        name: "More actions for Plan the science fair project",
      })
      .click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(status).toHaveText(message);
    await expect(
      page.getByRole("button", { name: "Start Plan the science fair project" }),
    ).toBeFocused();
  }
  const seen = await page.evaluate(
    () => (window as unknown as { seen: string[] }).seen,
  );
  const changes = seen.filter((text, index) => text !== seen[index - 1]);
  expect(changes.filter((text) => text === message)).toHaveLength(2);
  expect(changes).toContain("");
});

test("popup: Start timer begins a block with the title only", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 420, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const input = await openTaskForm(page);
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(
    page.getByText("Type what you're working on first."),
  ).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill("Read the paper");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(
    page.locator(".plover-phase").filter({ hasText: /^Focus$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Read the paper" }),
  ).toBeVisible();
  const local = await serviceWorker.evaluate(() =>
    chrome.storage.local.get(["tasks", "activeTaskId"]),
  );
  const tasks = local.tasks as {
    id: string;
    title: string;
    steps: unknown[];
  }[];
  const task = tasks.find((entry) => entry.title === "Read the paper");
  expect(task?.steps).toEqual([]);
  expect(local.activeTaskId).toBe(task?.id);
});

const titleBox = (page: Page) =>
  page.getByRole("textbox", { name: "What are you working on?" });

test("popup: a half-written task survives a tab switch and a closed popup", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await (await openTaskForm(page)).fill("History essay");
  await openStepEditor(page, signIn);
  await page.getByRole("textbox", { name: "Step 1" }).fill("Pick a topic");
  await page.getByRole("textbox", { name: "Step 1" }).press("Enter");
  await page.getByRole("textbox", { name: "Step 2" }).fill("Find a source");

  const expectDraft = async () => {
    await expect(titleBox(page)).toHaveValue("History essay");
    await expect(page.getByRole("textbox", { name: "Step 1" })).toHaveValue(
      "Pick a topic",
    );
    await expect(page.getByRole("textbox", { name: "Step 2" })).toHaveValue(
      "Find a source",
    );
  };
  await page.getByRole("tab", { name: "Timer" }).click();
  const tasksTab = page.getByRole("tab", { name: "Tasks" });
  await tasksTab.click();
  await expectDraft();
  await expect(tasksTab).toBeFocused();
  await page.reload();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expectDraft();

  await page.getByRole("button", { name: "Close the task form" }).click();
  await page.reload();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(page.getByText("What's on your plate?")).toBeVisible();
  await expect(titleBox(page)).toHaveCount(0);
});

test("popup: starting a half-written task clears the draft", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await (await openTaskForm(page)).fill("History essay");
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(page.getByText("What's on your plate?")).toBeVisible();
  await expect(titleBox(page)).toHaveCount(0);
});

test("popup: a task can be added while a block runs, without touching it", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  const running = () =>
    serviceWorker.evaluate(() =>
      chrome.storage.local.get(["timer", "activeTaskId"]),
    );
  const before = await running();
  await (await openTaskForm(page)).fill("Email my tutor");
  await expect(page.getByRole("button", { name: "Start timer" })).toHaveCount(
    0,
  );
  await shot(page, "popup-add-during-block");
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(page.getByText("Your tasks · 1")).toBeVisible();
  await expect(titleBox(page)).toHaveValue("");
  await openStepEditorWith(page, "Read chapter 4", "Skim the headings");
  await expect(page.getByRole("button", { name: "Start timer" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Add to list" }).click();
  await expect(page.getByText("Your tasks · 2")).toBeVisible();
  expect(await running()).toEqual(before);
});

async function openStepEditorWith(page: Page, title: string, step: string) {
  await titleBox(page).fill(title);
  await titleBox(page).press("Enter");
  await page.getByRole("textbox", { name: "Step 1" }).fill(step);
}

test("popup: Edit changes a saved task and keeps its time and ticks", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  const essay = {
    id: "t1",
    title: "Essay",
    steps: [
      { id: "s1", title: "Outline", done: true },
      { id: "s2", title: "Draft", done: false },
    ],
    createdAt: now,
    doneAt: null,
    parked: { remainingMs: 720_000, blocksCompleted: 1, parkedAt: now },
    lastActiveAt: now,
  };
  await seed({ tasks: [essay] });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: "More actions for Essay" }).click();
  await shot(page, "popup-task-menu");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const title = page.getByRole("textbox", { name: "Edit task" });
  await expect(title).toBeFocused();
  await title.fill("History essay");
  await page.getByRole("textbox", { name: "Step 2" }).press("Enter");
  await page.getByRole("textbox", { name: "Step 3" }).fill("Cite");
  await shot(page, "popup-edit-task");
  await page.getByRole("button", { name: "More actions for Essay" }).click();
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Resume History essay" }),
  ).toBeFocused();
  await expect(page.locator(".plover-sr")).toHaveText("Saved “History essay”.");
  await expect(title).toHaveCount(0);
  const { tasks } = await serviceWorker.evaluate(() =>
    chrome.storage.local.get<{ tasks: (typeof essay)[] }>("tasks"),
  );
  expect(tasks).toMatchObject([
    {
      ...essay,
      title: "History essay",
      steps: [...essay.steps, { title: "Cite", done: false }],
    },
  ]);
});

test("popup: editing a task with many steps keeps Save in reach", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    tasks: [
      {
        id: "t1",
        title: "Thesis",
        steps: Array.from({ length: 12 }, (_, index) => ({
          id: `s${index}`,
          title: `Chapter ${index + 1}`,
          done: false,
        })),
        createdAt: now,
        doneAt: null,
        lastActiveAt: now,
      },
    ],
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: "More actions for Thesis" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await shot(page, "popup-edit-long-task");
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeInViewport({ ratio: 1 });
});

for (const tab of ["Tasks", "Blocking"])
  test(`popup: signed out, ${tab} leads to the sign-in form`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 380, height: 600 });
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.getByRole("tab", { name: tab }).click();
    await shot(page, `popup-signed-out-${tab.toLowerCase()}`);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
  });

test("popup: a 25-minute block starts at 25:00", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const clocks = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    new MutationObserver(() => {
      for (const [time] of document.body.innerText.matchAll(/\d\d:\d\d/g))
        seen.add(time);
    }).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return seen;
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.waitForTimeout(300 * attempt);
    await page.getByRole("button", { name: "Start timer" }).click();
    await expect(page.getByText("24:59")).toBeVisible();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
  }
  const seen = await clocks.evaluate((times) => [...times]);
  expect(seen).toContain("25:00");
  expect(seen).not.toContain("25:01");
});

test("panel: saving an edit begun in the popup closes the form there too", async ({
  context,
  extensionId,
  signIn,
  seed,
  serviceWorker,
}) => {
  await signIn();
  await seed({
    tasks: [
      { id: "t1", title: "Essay", steps: [], createdAt: 1, doneAt: null },
    ],
  });
  await serviceWorker.evaluate(() =>
    chrome.storage.session.set({
      taskDraft: { id: "t1", isNew: false, title: "Essay v2", steps: [] },
    }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/panel.html`);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Edit task")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start timer" })).toBeVisible();
});

const slowReplies = (page: Page) =>
  page.evaluate(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    Object.assign(chrome.runtime, {
      sendMessage: async (message: unknown) => {
        const reply: unknown = await send(message);
        await new Promise((resolve) => setTimeout(resolve, 500));
        return reply;
      },
    });
  });

test("popup: closing it mid-save never lets the next task replace the saved one", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    stopwatch: {
      taskId: null,
      taskTitle: null,
      startedAt: Date.now(),
      pausedAt: null,
      pausedMs: 0,
    },
  });
  const open = async () => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await page.getByRole("tab", { name: "Tasks" }).click();
    return page;
  };
  const first = await open();
  await first.getByRole("button", { name: /^Add (a|my own) task$/ }).click();
  const name = "What are you working on?";
  await first.getByRole("textbox", { name }).fill("History essay");
  await slowReplies(first);
  await first.getByRole("button", { name: "Add to list" }).click();
  await first.getByRole("textbox", { name }).fill("Next thing");
  await first.waitForTimeout(150);
  await first.close();
  const second = await open();
  await expect(second.getByRole("textbox", { name })).toHaveValue("Next thing");
  await second.getByRole("button", { name: "Add to list" }).click();
  for (const title of ["History essay", "Next thing"])
    await expect(second.getByText(title, { exact: true })).toBeVisible();
});

test("popup: text typed while an edit is being saved is kept", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({
    tasks: [
      { id: "t1", title: "Essay", steps: [], createdAt: 1, doneAt: null },
    ],
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: /^More/ }).click();
  await page.getByText("Edit", { exact: true }).click();
  const title = page.getByRole("textbox", { name: "Edit task" });
  await title.fill("Essay v2");
  await slowReplies(page);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await title.fill("Essay v3");
  await page.waitForTimeout(900);
  await expect(title).toHaveValue("Essay v3");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(title).toHaveCount(0);
  await expect(page.getByText("Essay v3", { exact: true })).toBeVisible();
});

test("popup: text typed while a task is being added is kept", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: /^Add (a|my own) task$/ }).click();
  const title = page.getByRole("textbox", { name: "What are you working on?" });
  await title.fill("History essay");
  await title.press("Enter");
  await page.getByRole("textbox", { name: "Step 1" }).fill("Outline");
  await slowReplies(page);
  await page.getByRole("button", { name: "Add to list" }).click();
  await title.fill("Next thing");
  await expect(page.getByText("History essay")).toBeVisible();
  await page.waitForTimeout(900);
  await expect(title).toHaveValue("Next thing");
});

test("popup: Sign in works while a stopwatch runs", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({
    needsSignIn: true,
    stopwatch: {
      taskId: null,
      taskTitle: null,
      startedAt: Date.now() - 60_000,
      pausedAt: null,
      pausedMs: 0,
    },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("textbox", { name: /email/i })).toBeVisible();
  await shot(page, "popup-signin-stopwatch");
});

const runningEssay = (stepCount: number) => {
  const now = Date.now();
  return {
    tasks: [
      {
        id: "t1",
        title: "Histroy essay",
        steps: Array.from({ length: stepCount }, (_, index) => ({
          id: `s${index}`,
          title: `Part ${index + 1}`,
          done: index === 0,
        })),
        createdAt: now,
        doneAt: null,
        parked: null,
        lastActiveAt: now,
      },
    ],
    activeTaskId: "t1",
    timer: {
      phase: "work",
      phaseEndsAt: now + 18 * 60_000,
      blocksCompleted: 0,
      pausedAt: null,
    },
    phaseStartedAt: now - 7 * 60_000,
    cycleId: "c1",
  };
};

async function openRunningPopup(context: BrowserContext, extensionId: string) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  return page;
}

test("popup: the running task can be edited without stopping the timer", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  const start = runningEssay(2);
  await seed(start);
  const first = await openRunningPopup(context, extensionId);
  await shot(first, "popup-running-edit-button");
  const edit = { name: "Edit task" };
  await first.getByRole("button", edit).click();
  await expect(first.getByRole("textbox", edit)).toBeFocused();
  await first.getByRole("textbox", edit).fill("History essay");
  await shot(first, "popup-running-edit");
  await first.close();

  const page = await openRunningPopup(context, extensionId);
  await expect(page.getByRole("textbox", edit)).toHaveValue("History essay");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("textbox", { name: "Step 3" }).fill("Cite");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "History essay" }),
  ).toBeVisible();
  await expect(page.getByRole("button", edit)).toBeFocused();
  await expect(page.getByRole("checkbox", { name: "Part 1" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Cite" })).toBeVisible();
  const { timer, activeTaskId } = await serviceWorker.evaluate(() =>
    chrome.storage.local.get<{ timer: unknown; activeTaskId: string }>([
      "timer",
      "activeTaskId",
    ]),
  );
  expect({ timer, activeTaskId }).toEqual({
    timer: start.timer,
    activeTaskId: "t1",
  });

  await page.getByRole("button", edit).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", edit)).toBeFocused();
});

for (const steps of [0, 2, 5, 12])
  test(`popup: editing a running task with ${steps} steps keeps Save in view`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed(runningEssay(steps));
    const page = await openRunningPopup(context, extensionId);
    await page.getByRole("button", { name: "Edit task" }).click();
    await shot(page, `popup-running-edit-${steps}`);
    for (const name of ["Save", "Pause"])
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeInViewport({ ratio: 1 });
  });

test("popup: marking a task done mid-edit closes its form, and Undo brings the text back", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(2));
  const page = await openRunningPopup(context, extensionId);
  const title = page.getByRole("textbox", { name: "Edit task" });
  await page.getByRole("button", { name: "Edit task" }).click();
  await title.fill("History essay");
  await page.getByRole("button", { name: "Mark task done" }).click();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await expect(page.getByText("All done. What's next?")).toBeVisible();
  await expect(title).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(title).toHaveValue("History essay");
});

test("popup: a check-in waits above an edit without losing its text", async ({
  context,
  extensionId,
  signIn,
  seed,
  serviceWorker,
}) => {
  await signIn();
  await seed(runningEssay(3));
  const page = await openRunningPopup(context, extensionId);
  const title = page.getByRole("textbox", { name: "Edit task" });
  await page.getByRole("button", { name: "Edit task" }).click();
  await title.fill("History essay");
  const setPending = (checkInPending: boolean) =>
    serviceWorker.evaluate(async (pending) => {
      const { transient } = await chrome.storage.local.get<{
        transient?: object;
      }>("transient");
      await chrome.storage.local.set({
        transient: {
          checkInTaskId: null,
          nudgeText: null,
          nudgeUntil: 0,
          celebrateUntil: 0,
          extendOffer: false,
          awaitingStart: false,
          ...transient,
          checkInPending: pending,
        },
      });
    }, checkInPending);
  await setPending(true);
  await expect(title).toHaveCount(0);
  await setPending(false);
  await expect(title).toHaveValue("History essay");
});

test("panel: the running task can be edited in the in-page panel", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(2));
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(`chrome-extension://${extensionId}/panel.html`);
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByRole("textbox", { name: "Edit task" }).fill("History essay");
  await shot(page, "panel-running-edit");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "History essay" }),
  ).toBeVisible();
});

test("popup: a step can be added to a running task whose steps are all ticked", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(2));
  const page = await openRunningPopup(context, extensionId);
  await page.getByRole("checkbox", { name: "Part 2" }).click();
  await expect(page.getByRole("checkbox", { name: "Part 2" })).toBeChecked();
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByRole("textbox", { name: "Step 3" }).fill("Cite");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Cite" })).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("popup: a break ending mid-edit leaves the keyboard in the form", async ({
  context,
  extensionId,
  signIn,
  seed,
  serviceWorker,
}) => {
  await signIn();
  const start = runningEssay(2);
  await seed({ ...start, timer: { ...start.timer, phase: "shortBreak" } });
  const page = await openRunningPopup(context, extensionId);
  await page.getByRole("button", { name: "Edit task" }).click();
  const title = page.getByRole("textbox", { name: "Edit task" });
  await title.fill("History");
  await serviceWorker.evaluate(async () => {
    const { timer } = await chrome.storage.local.get<{ timer: object }>(
      "timer",
    );
    const now = Date.now();
    await chrome.storage.local.set({ timer: { ...timer, phaseEndsAt: now } });
    await chrome.alarms.create("timer-phase", { when: now + 50 });
  });
  await expect(page.getByText("Ready for the next block?")).toBeVisible();
  await page.keyboard.type(" essay");
  await expect(title).toHaveValue("History essay");
  await expect(page.getByText("Ready for the next block?")).toBeVisible();
});

test("popup: an edit keeps Save in view with every banner due", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  const now = Date.now();
  await seed({
    ...runningEssay(12),
    calendarConnected: true,
    calendar: {
      events: [
        {
          id: "e1",
          title: "Seminar",
          start: now + 20 * 60_000,
          end: now + 50 * 60_000,
        },
      ],
      fetchedAt: now,
    },
    transient: {
      checkInPending: false,
      checkInTaskId: null,
      nudgeText: "Still on your essay? A small step counts, even a messy one.",
      nudgeUntil: now + 60_000,
      celebrateUntil: 0,
      extendOffer: false,
      awaitingStart: false,
    },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.assign(chrome.permissions, {
      contains: () => Promise.resolve(false),
    });
  });
  await page.setViewportSize({ width: 380, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByText(/Seminar/)).toBeVisible();
  await page.getByRole("button", { name: "Edit task" }).click();
  const overflow = await page
    .locator(".plover-view")
    .evaluate((view) => view.scrollHeight - view.clientHeight);
  expect(overflow).toBeLessThanOrEqual(0);
  await shot(page, "popup-running-edit-banners");
  for (const name of ["Save", "Pause"])
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeInViewport({ ratio: 1 });
});

test("popup: Undo brings an edit back after another form was opened and closed", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(2));
  const page = await openRunningPopup(context, extensionId);
  await page.getByRole("button", { name: "Edit task" }).click();
  const title = page.getByRole("textbox", { name: "Edit task" });
  await title.fill("History essay");
  await page.getByRole("button", { name: "Mark task done" }).click();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: /^Add (a|my own) task$/ }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(title).toHaveValue("History essay");
});

test("popup: saving the running task's edit from Tasks keeps keyboard focus", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(2));
  const page = await openRunningPopup(context, extensionId);
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByRole("tab", { name: "Tasks" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^Add (a|my own) task$/ }),
  ).toBeFocused();
});

test("popup: a long step list still scrolls to its end after a tick", async ({
  context,
  extensionId,
  signIn,
  seed,
}) => {
  await signIn();
  await seed(runningEssay(12));
  const page = await openRunningPopup(context, extensionId);
  await page.getByRole("checkbox", { name: "Part 2" }).click();
  await page.locator(".plover-steps-active").hover();
  for (let turn = 0; turn < 12; turn++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(60);
  }
  await expect(page.getByRole("checkbox", { name: "Part 12" })).toBeInViewport({
    ratio: 1,
  });
});
