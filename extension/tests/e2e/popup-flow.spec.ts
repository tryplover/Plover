import { expect, shot, test } from "./fixtures";
import type { Page } from "@playwright/test";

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

test("popup: a 25-minute block starts at 25:00", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.evaluate(() => {
    const win = window as unknown as { seen: Set<string> };
    win.seen = new Set();
    new MutationObserver(() => {
      for (const [time] of document.body.innerText.matchAll(/\d\d:\d\d/g))
        win.seen.add(time);
    }).observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.waitForTimeout(300 * attempt);
    await page.getByRole("button", { name: "Start timer" }).click();
    await expect(page.getByText("24:59")).toBeVisible();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
  }
  const seen = await page.evaluate(() => [
    ...(window as unknown as { seen: Set<string> }).seen,
  ]);
  expect(seen).toContain("25:00");
  expect(seen).not.toContain("25:01");
});
