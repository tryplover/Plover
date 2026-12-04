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
      blockingOn: true,
      focus: { on: false, startedAt: null },
    }),
  );
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  await expect(p.getByText("news.example.com", { exact: true })).toBeVisible();
  await expect(p.getByRole("link", { name: /Continue to/ })).toHaveCount(0);
  await expect(p.getByRole("button", { name: "Go back" })).toBeVisible();
  await shot(p, "blocked-1-site");
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({ blockingOn: false }),
  );
  const link = p.getByRole("link", { name: "Continue to news.example.com" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", target);
  await shot(p, "blocked-2-continue");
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
      blockingOn: true,
      focus: { on: false, startedAt: null },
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
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  const trigger = p.getByRole("button", { name: "Open for a few minutes…" });
  await trigger.click();
  const dialog = p.getByRole("dialog", {
    name: "Open news.example.com for a few minutes?",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Minutes" })).toHaveValue(
    "5",
  );
  await dialog.getByRole("button", { name: "More minutes" }).click();
  await dialog.getByRole("button", { name: "More minutes" }).click();
  await shot(p, "blocked-3-peek-dialog");
  await p.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("button", { name: "Open for 7 min" }).click();
  await expect(p).toHaveURL(target);
  await expect(p.getByRole("heading", { name: "News page" })).toBeVisible();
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

test("blocked page: Go back skips the site in a tab blocked while open", async ({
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
  const p = await context.newPage();
  await p.goto("https://start.test/");
  await p.goto(target);
  const opened = context.waitForEvent("page");
  await serviceWorker.evaluate((url) => chrome.tabs.create({ url }), target);
  const lone = await opened;
  await lone.waitForURL(target);
  await serviceWorker.evaluate(async () => {
    await chrome.storage.local.set({
      blockingOn: true,
      focus: { on: false, startedAt: null },
    });
    await chrome.storage.sync.set({ settings: { blocklist: ["example.com"] } });
  });
  await expect(p).toHaveURL(
    `chrome-extension://${extensionId}/blocked.html#from=tab&${target}`,
  );
  await expect(lone.getByRole("button", { name: "Close tab" })).toBeVisible();
  await p.getByRole("button", { name: "Go back" }).click();
  await expect(p).toHaveURL("https://start.test/");
});
