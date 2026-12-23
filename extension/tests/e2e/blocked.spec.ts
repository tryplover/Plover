import { expect, shot, test } from "./fixtures";

const target = "https://news.example.com/docs/page?x=1";

test("blocked page: names the site, then offers to continue", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({
      focus: { on: true, startedAt: Date.now() },
    }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  await expect(
    page.getByText("news.example.com", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Continue to/ })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Back to work" }),
  ).toBeVisible();
  await shot(page, "blocked-1-site");
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({ focus: { on: false, startedAt: null } }),
  );
  const link = page.getByRole("link", { name: "Continue to news.example.com" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", target);
  await shot(page, "blocked-2-continue");
});

test("blocked page: opens the site for a few minutes", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await context.route("https://news.example.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>News</title><h1>News page</h1>",
    }),
  );
  await serviceWorker.evaluate(async () => {
    await chrome.storage.local.set({
      focus: { on: true, startedAt: Date.now() },
    });
    await chrome.storage.sync.set({ settings: { blocklist: ["example.com"] } });
  });
  await expect
    .poll(() =>
      serviceWorker.evaluate(
        async () =>
          (await chrome.declarativeNetRequest.getDynamicRules()).length,
      ),
    )
    .toBe(1);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  const trigger = page.getByRole("button", { name: "Open for a few minutes…" });
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: "Open news.example.com for a few minutes?",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("spinbutton", { name: "Minutes" })).toHaveValue(
    "5",
  );
  const minutes = dialog.getByRole("spinbutton", { name: "Minutes" });
  await expect(minutes).toBeFocused();
  for (const name of ["Decrease minutes", "Increase minutes"]) {
    const height = await dialog.getByRole("button", { name }).evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return Array.from(
        { length: 81 },
        (_, index) => top + height / 2 + index - 40,
      ).filter((edge) =>
        el.contains(document.elementFromPoint(left + width / 2, edge)),
      ).length;
    });
    expect(height).toBeGreaterThanOrEqual(44);
  }
  await dialog.getByRole("button", { name: "Increase minutes" }).click();
  await dialog.getByRole("button", { name: "Increase minutes" }).click();
  await expect(dialog.getByRole("heading")).toHaveCSS(
    "font-family",
    /^"?Fredoka/,
  );
  await expect(
    dialog.getByRole("button", { name: "Increase minutes" }),
  ).toHaveCSS("box-shadow", "none");
  await shot(page, "blocked-3-peek-dialog");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("button", { name: "Open for 7 min" }).click();
  await expect(page).toHaveURL(target);
  await expect(page.getByRole("heading", { name: "News page" })).toBeVisible();
  const peeks = await serviceWorker.evaluate(
    async () => (await chrome.storage.local.get("peeks")).peeks as object,
  );
  expect(Object.keys(peeks)).toEqual(["example.com"]);
  await expect
    .poll(() =>
      serviceWorker.evaluate(
        async () =>
          (await chrome.declarativeNetRequest.getDynamicRules()).length,
      ),
    )
    .toBe(0);
});

test("blocked page: Back to work skips the site in a tab blocked while open", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await context.route(
    /^https:\/\/(start\.test|news\.example\.com)\//,
    (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Page</title><h1>A page</h1>",
      }),
  );
  const page = await context.newPage();
  await page.goto("https://start.test/");
  await page.goto(target);
  const opened = context.waitForEvent("page");
  await serviceWorker.evaluate((url) => chrome.tabs.create({ url }), target);
  const lone = await opened;
  await lone.waitForURL(target);
  await serviceWorker.evaluate(async () => {
    await chrome.storage.local.set({
      focus: { on: true, startedAt: Date.now() },
    });
    await chrome.storage.sync.set({ settings: { blocklist: ["example.com"] } });
  });
  await expect(page).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#from=tab&${target}`,
  );
  await expect(lone.getByRole("button", { name: "Close tab" })).toBeVisible();
  await page.getByRole("button", { name: "Back to work" }).click();
  await expect(page).toHaveURL("https://start.test/");
});

test("blocked page: shows the task and asks before ending focus", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({
      focus: { on: true, startedAt: Date.now() },
      activeTaskId: "t1",
      tasks: [
        {
          id: "t1",
          title: "Write the essay",
          createdAt: Date.now(),
          doneAt: null,
          steps: [
            { id: "a", title: "Outline", done: true },
            { id: "b", title: "Draft the hook", done: false },
          ],
        },
      ],
    }),
  );
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  await expect(
    page.getByRole("heading", { name: "Blocked while focus mode is on" }),
  ).toBeVisible();
  await expect(
    page.getByText("You were on: Write the essay · Draft the hook"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Back to work" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "End focus early" }).click();
  await expect(page.getByRole("button", { name: "Keep going" })).toBeFocused();
  await shot(page, "blocked-4-confirm");
  await page.getByRole("button", { name: "Keep going" }).click();
  await expect(
    page.getByRole("button", { name: "End focus early" }),
  ).toBeFocused();
  const on = () =>
    serviceWorker.evaluate(async () => {
      const storage = await chrome.storage.local.get("focus");
      return (storage.focus as { on: boolean }).on;
    });
  expect(await on()).toBe(true);
  await page.getByRole("button", { name: "End focus early" }).click();
  await expect(
    page.getByText("This ends focus mode and unblocks all sites."),
  ).toBeVisible();
  await page.getByRole("button", { name: "End focus", exact: true }).click();
  await expect.poll(on).toBe(false);
  await expect(page.getByRole("link", { name: /Continue to/ })).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`blocked page: the bird nods at most once, then holds still (${reducedMotion})`, async ({
    context,
    extensionId,
    seed,
    signIn,
  }) => {
    await signIn();
    await seed({ focus: { on: true, startedAt: Date.now() } });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion });
    await page.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
    const back = page.getByRole("button", { name: "Back to work" });
    await expect(back).toBeVisible();
    await expect(page.locator(".blocked-nod img")).toBeVisible();
    const before = await back.boundingBox();
    const nods = await page.locator(".blocked-nod").evaluate(async (bird) => {
      const animations = bird.getAnimations({ subtree: true });
      const timings = animations.map((animation) =>
        animation.effect?.getComputedTiming(),
      );
      await Promise.all(animations.map((animation) => animation.finished));
      return {
        iterations: timings.map((timing) => timing?.iterations),
        endsWithin: Math.max(
          0,
          ...timings.map((timing) => Number(timing?.endTime)),
        ),
        left: bird.getAnimations({ subtree: true }).length,
      };
    });
    expect(nods.iterations).toEqual(reducedMotion === "reduce" ? [] : [1]);
    expect(nods.endsWithin).toBeLessThanOrEqual(2000);
    expect(nods.left).toBe(0);
    expect(await back.boundingBox()).toEqual(before);
  });
}
