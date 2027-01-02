import type { Worker } from "@playwright/test";
import { expect, shot, test } from "./fixtures";

test("settings: stepper and the free work-length choice", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const field = page.getByRole("spinbutton", { name: "Short break" });
  await field.fill("");
  await field.press("Enter");
  await expect(field).toHaveValue("1");
  const synced = (key: "shortBreakMinutes" | "workMinutes") =>
    serviceWorker.evaluate(async (settingKey) => {
      const { settings } = await chrome.storage.sync.get<{
        settings?: object;
      }>("settings");
      return (settings as Record<string, number> | undefined)?.[settingKey];
    }, key);
  await expect.poll(() => synced("shortBreakMinutes")).toBe(1);
  await expect(
    page.getByRole("button", { name: "Decrease short break" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Increase short break" }).click();
  await expect(field).toHaveValue("2");
  await expect(field).toHaveAttribute("aria-valuetext", "2 minutes");
  await expect(field.locator("..").locator(".plover-sr")).toHaveText(
    "2 minutes",
  );
  await field.press("ArrowUp");
  await expect(field).toHaveValue("3");
  await field.press("Home");
  await expect(field).toHaveValue("1");
  await expect(
    page.getByRole("button", { name: "Increase short break" }),
  ).toHaveAttribute("tabindex", "-1");

  const work = page.getByRole("radiogroup", { name: "Work block" });
  await expect(work.getByRole("radio", { name: "25 min" })).toBeChecked();
  await work.getByText("15 min").click();
  await expect.poll(() => synced("workMinutes")).toBe(15);
  await expect(page.getByText("Custom lengths with Pro.")).toBeVisible();
  await shot(page, "settings-1-work-block");
});

test("settings: layout, heads-up lead and shortcut", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(8);
  await nav.getByRole("link", { name: "Keyboard shortcut" }).click();
  await expect(page.getByText("Alt+Shift+O")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Change shortcut" }),
  ).toBeVisible();
  await shot(page, "settings-3-wide");

  await nav.getByRole("link", { name: "Calendar" }).click();
  await page.locator("label.segment", { hasText: "10 min" }).click();
  await expect(page.getByRole("radio", { name: "10 min" })).toBeChecked();
  await expect
    .poll(() =>
      serviceWorker.evaluate(async () => {
        const { settings } = await chrome.storage.sync.get<{
          settings?: object;
        }>("settings");
        return (settings as { headsUpMinutes?: number } | undefined)
          ?.headsUpMinutes;
      }),
    )
    .toBe(10);

  await page.setViewportSize({ width: 700, height: 1100 });
  await expect(nav).toBeVisible();
  await shot(page, "settings-4-narrow");

  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.emulateMedia({ colorScheme: "dark" });
  await shot(page, "settings-5-dark");
});

test("settings: site list names, focus and announcements", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html#blocking`);
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  for (const site of ["youtube.com", "reddit.com"]) {
    await input.fill(site);
    await input.press("Enter");
    await expect(
      page.getByRole("button", { name: `Remove ${site}` }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("status").filter({ hasText: "Added" }),
  ).toHaveText("Added reddit.com");
  await shot(page, "settings-2-site-list");
  await page.getByRole("button", { name: "Remove youtube.com" }).click();
  await expect(
    page.getByRole("button", { name: "Remove reddit.com" }),
  ).toBeFocused();
  await expect(
    page.getByRole("status").filter({ hasText: "Removed" }),
  ).toHaveText("Removed youtube.com");
  await page.getByRole("button", { name: "Remove reddit.com" }).click();
  await expect(input).toBeFocused();
});

test("settings: each nav link shows one section, survives reload and Back", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  const titles = [
    "Focus",
    "Blocking",
    "Where Plover appears",
    "Calendar",
    "Appearance",
    "Keyboard shortcut",
    "Account",
  ];
  for (const title of titles) {
    const link = nav.getByRole("link", { name: title, exact: true });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(nav.locator("[aria-current]")).toHaveCount(1);
    await expect(page.locator("section.settings-card:visible")).toHaveCount(1);
    await expect(page.locator("section.settings-card:visible h2")).toHaveText(
      title,
    );
    await expect(page).toHaveTitle(`${title} · Plover settings`);
    if (title !== "Focus") {
      await expect(
        page.getByRole("heading", { name: title, level: 2 }),
      ).toBeFocused();
    }
  }
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Account", level: 2 }),
  ).toBeVisible();
  await expect(page.locator("section.settings-card:visible")).toHaveCount(1);
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Keyboard shortcut", level: 2 }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "Keyboard shortcut" }),
  ).toHaveAttribute("aria-current", "page");
});

test("settings: #blocked-sites opens Blocking and focuses its input", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(
    `chrome-extension://${extensionId}/options.html#blocked-sites`,
  );
  await expect(
    page.getByRole("textbox", { name: "Blocked sites" }),
  ).toBeFocused();
  await expect(
    page.getByRole("navigation").getByRole("link", { name: "Blocking" }),
  ).toHaveAttribute("aria-current", "page");
});

test("settings: the heading stays visible on the #blocked-sites link and the navigation after it", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto(
    `chrome-extension://${extensionId}/options.html#blocked-sites`,
  );
  const heading = page.getByRole("heading", { name: "Settings", level: 1 });
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport({ ratio: 1 });
  await expect(heading).toBeInViewport({ ratio: 1 });

  const planLink = page.getByRole("link", { name: "Plan", exact: true });
  await planLink.focus();
  await planLink.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Plan", level: 2 }),
  ).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect(input).toBeVisible();
  await expect(heading).toBeInViewport({ ratio: 1 });
  await page.goForward();
  await expect(input).toBeHidden();
  await expect(heading).toBeInViewport({ ratio: 1 });
});

test("settings: with a long list on a short screen, #blocked-sites scrolls the page to its input", async ({
  context,
  extensionId,
  serviceWorker,
  seed,
  signIn,
}) => {
  await signIn();
  await seed({ plan: { plan: "paid", checkedAt: Date.now() } });
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: {
        blocklist: Array.from(
          { length: 20 },
          (_, index) => `site${index + 1}.com`,
        ),
      },
    }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 500 });
  await page.goto(
    `chrome-extension://${extensionId}/options.html#blocked-sites`,
  );
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(
    page.getByRole("heading", { name: "Settings", level: 1 }),
  ).toBeInViewport({ ratio: 1 });
});

test("popup: Blocking view adds by typing and by suggestion, removes, and leaves the switch for the user", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 420, height: 720 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Tasks" }).click();
  await expect(
    popup.getByRole("heading", { name: "What's on your plate?" }),
  ).toBeVisible();
  await shot(popup, "popup-7-tasks-empty");
  await popup.getByRole("button", { name: "Add my own task" }).click();
  await expect(
    popup.getByRole("textbox", { name: "What are you working on?" }),
  ).toBeFocused();

  await popup.getByRole("tab", { name: "Blocking" }).click();
  await expect(popup.getByText("No sites blocked yet.")).toBeVisible();
  await shot(popup, "popup-5-blocking-empty");
  const blocklist = () =>
    serviceWorker.evaluate(async () => {
      const { settings } = await chrome.storage.sync.get<{
        settings?: object;
      }>("settings");
      return (settings as { blocklist?: string[] } | undefined)?.blocklist;
    });

  const input = popup.getByRole("textbox", { name: "Add a site to block" });
  await input.fill("youtube");
  await input.press("Enter");
  await expect(
    popup.getByRole("button", { name: "Remove youtube.com" }),
  ).toBeVisible();
  const focusMode = popup.getByRole("switch", { name: "Focus mode" });
  await expect(focusMode).not.toBeChecked();
  await expect(
    popup.getByRole("button", { name: "Turn on blocking" }),
  ).toHaveCount(0);
  await expect(
    popup.getByRole("button", { name: "Add youtube.com" }),
  ).toHaveCount(0);

  await popup.getByRole("button", { name: "Add reddit.com" }).click();
  await expect(
    popup.getByRole("button", { name: "Remove reddit.com" }),
  ).toBeVisible();
  await expect(input).toBeFocused();
  await expect.poll(blocklist).toEqual(["youtube.com", "reddit.com"]);
  await shot(popup, "popup-6-blocking-list");

  await expect(focusMode).not.toBeChecked();
  await focusMode.click();
  await expect(focusMode).toBeChecked();

  await popup.getByRole("button", { name: "Remove youtube.com" }).click();
  await expect.poll(blocklist).toEqual(["reddit.com"]);
});

test("popup: the empty Blocking status is plain text, and Quick add is two even columns", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 380, height: 600 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Blocking" }).click();
  const status = popup.getByText("No sites blocked yet.");
  await expect(status).toBeVisible();
  await expect(
    popup.getByRole("button", { name: "No sites blocked yet." }),
  ).toHaveCount(0);
  await status.click();
  const input = popup.getByRole("textbox", { name: "Add a site to block" });
  await expect(input).toBeFocused();

  const boxes = await popup
    .getByRole("list", { name: "Suggested sites" })
    .getByRole("button")
    .evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, width, height } = button.getBoundingClientRect();
        return {
          column: `${Math.round(x)}+${Math.round(width)}`,
          height,
          fits: button.scrollWidth <= button.clientWidth,
        };
      }),
    );
  expect(boxes).toHaveLength(6);
  expect(new Set(boxes.map((box) => box.column)).size).toBe(2);
  expect(boxes.every((box) => box.fits && box.height >= 44)).toBe(true);

  await popup.keyboard.press("Tab");
  await popup.keyboard.press("Tab");
  await expect(
    popup.getByRole("button", { name: "Add youtube.com" }),
  ).toBeFocused();
  await popup.keyboard.press("Enter");
  await expect(
    popup.getByRole("button", { name: "Remove youtube.com" }),
  ).toBeVisible();
  await expect(status).toHaveCount(0);
});

test("settings: start the next block automatically toggle", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const toggle = page.getByRole("switch", {
    name: "Start the next block automatically",
  });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(
    page.getByText("Plover waits for you after each break."),
  ).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect
    .poll(() =>
      serviceWorker.evaluate(async () => {
        const { settings } = await chrome.storage.sync.get<{
          settings?: object;
        }>("settings");
        return (settings as { autoStartWork?: boolean } | undefined)
          ?.autoStartWork;
      }),
    )
    .toBe(true);
});

test("settings: blocked site says when a path was dropped", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html#blocking`);
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  await expect(input).toHaveAccessibleDescription(
    "Blocks subdomains too. Up to 3 sites on Free.",
  );
  await input.fill("github.com/tryplover/issues?q=1");
  await input.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Added" }),
  ).toHaveText(
    "Added github.com: the whole site (Plover blocks by domain, not by page)",
  );
  await input.fill("example.com");
  await input.press("Enter");
  await expect(
    page.getByRole("status").filter({ hasText: "Added" }),
  ).toHaveText("Added example.com");
});

test("settings: the free plan blocks 3 sites and offers Upgrade", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: { blocklist: ["a.com", "b.com", "c.com", "d.com"] },
    }),
  );
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto(`chrome-extension://${extensionId}/options.html#blocking`);
  const blocking = page.locator("#blocking");
  await expect(blocking.getByRole("textbox")).toHaveCount(0);
  await expect(
    blocking.getByText("Free blocks your first 3 sites.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(blocking.locator(".plover-blocklist-locked")).toHaveCount(1);
  await expect(
    blocking.getByRole("button", { name: /Upgrade to Plover Pro/ }),
  ).toBeVisible();
  await shot(page, "settings-plan-free");
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  await nav.getByRole("link", { name: "Focus" }).click();
  await expect(
    page
      .getByRole("radiogroup", { name: "Work block" })
      .getByRole("radio", { name: "25 min" }),
  ).toBeChecked();
  await nav.getByRole("link", { name: "Plan" }).click();
  await expect(page.getByText("Plover Free")).toBeVisible();
  await shot(page, "settings-plan-section");
  await nav.getByRole("link", { name: "Blocking" }).click();

  await blocking.getByRole("button", { name: "Remove d.com" }).click();
  await expect(blocking.getByRole("textbox")).toHaveCount(0);
  await blocking.getByRole("button", { name: "Remove c.com" }).click();
  await expect(
    blocking.getByRole("textbox", { name: "Blocked sites" }),
  ).toBeVisible();
});

test("popup blocking: the free plan stops at 3 sites", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({
      settings: { blocklist: ["a.com", "b.com"] },
    }),
  );
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 380, height: 700 });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Blocking" }).click();
  await popup.getByRole("button", { name: "Add youtube.com" }).click();
  await expect(
    popup.getByRole("button", { name: "Remove youtube.com" }),
  ).toBeVisible();
  await expect(
    popup.getByRole("textbox", { name: "Add a site to block" }),
  ).toHaveCount(0);
  await expect(popup.getByRole("button", { name: /^Add / })).toHaveCount(0);
  await expect(
    popup.getByText("Free blocks up to 3 sites.", { exact: false }),
  ).toBeVisible();
  await shot(popup, "popup-blocking-limit");
});

const PAID = { plan: "paid", checkedAt: Date.now(), trialEndsAt: null };

const storedSettings = (serviceWorker: Worker) =>
  serviceWorker.evaluate(
    async () =>
      (
        await chrome.storage.sync.get<{
          settings?: {
            workMinutes?: number;
            theme?: string;
            blocklist?: string[];
          };
        }>("settings")
      ).settings ?? {},
  );

test("settings: a typed number is kept when the tab closes", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: PAID });
  const open = async () => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    return page.getByRole("spinbutton", { name: "Work block" });
  };
  const field = await open();
  await field.fill("60");
  await expect
    .poll(async () => (await storedSettings(serviceWorker)).workMinutes)
    .toBe(60);
  await expect(field).toBeFocused();
  await field.page().close();
  await expect(await open()).toHaveValue("60");
});

test("settings: a held arrow key leaves later changes working, and a failed save says so", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: PAID });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const field = page.getByRole("spinbutton", { name: "Work block" });
  await field.focus();
  for (let count = 0; count < 65; count++) await page.keyboard.press("ArrowUp");
  for (let count = 0; count < 75; count++)
    await page.keyboard.press("ArrowDown");
  await expect(field).toHaveValue("15");
  await page.getByRole("link", { name: "Appearance" }).click();
  await page.getByText("Dark", { exact: true }).click();
  await expect
    .poll(() => storedSettings(serviceWorker))
    .toMatchObject({ workMinutes: 15, theme: "dark" });

  await page.evaluate(() => {
    chrome.storage.sync.set = () =>
      Promise.reject(new Error("MAX_WRITE_OPERATIONS_PER_MINUTE"));
  });
  await page.getByText("Light", { exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "I couldn't save that. Wait a moment and try again.",
  );
  await shot(page, "settings-save-failed");
  expect((await storedSettings(serviceWorker)).theme).toBe("dark");
});

test("settings: a full blocklist says so and keeps what was typed", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
  seed,
}) => {
  await signIn();
  await seed({ plan: PAID });
  const count = await serviceWorker.evaluate(async () => {
    const { settings = {} } = await chrome.storage.sync.get<{
      settings?: object;
    }>("settings");
    const blocklist: string[] = [];
    try {
      for (;;) {
        for (let add = 0; add < 20; add++)
          blocklist.push(`site-number-${blocklist.length}.example.com`);
        await chrome.storage.sync.set({ settings: { ...settings, blocklist } });
      }
    } catch {
      return blocklist.length;
    }
  });
  const room = count - 20;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html#blocking`);
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  const long = (index: number) =>
    `${"a".repeat(60)}.${"b".repeat(60)}${index}.com`;
  for (let index = 0; index < 6; index++) {
    await input.fill(long(index));
    await input.press("Enter");
  }
  await expect(page.getByRole("alert")).toHaveText(
    "Your list is full. Remove a site to add another.",
  );
  await expect(input).toHaveValue(long(5));
  const stored = (await storedSettings(serviceWorker)).blocklist ?? [];
  expect(stored.length).toBeGreaterThanOrEqual(room);
  expect(stored).not.toContain(long(5));
  await shot(page, "settings-full-blocklist");
});

for (const leave of ["close", "navigate"] as const) {
  test(`settings: a step is kept when the page goes at once (${leave})`, async ({
    context,
    extensionId,
    serviceWorker,
  }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/options.html`);
    await page
      .getByRole("spinbutton", { name: "Short break" })
      .press("ArrowUp");
    if (leave === "close") await page.close({ runBeforeUnload: true });
    else await page.goto("about:blank");
    await expect
      .poll(async () =>
        serviceWorker.evaluate(
          async () => (await chrome.storage.sync.get("settings")).settings,
        ),
      )
      .toMatchObject({ shortBreakMinutes: 6 });
  });
}

test("settings: a change made elsewhere wins over a step not saved yet", async ({
  context,
  extensionId,
  serviceWorker,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const field = page.getByRole("spinbutton", { name: "Short break" });
  await field.press("ArrowUp");
  await serviceWorker.evaluate(() =>
    chrome.storage.sync.set({ settings: { shortBreakMinutes: 20 } }),
  );
  await page.waitForTimeout(900);
  await expect(field).toHaveValue("20");
  await field.press("ArrowUp");
  await page.waitForTimeout(450);
  await field.press("ArrowUp");
  await page.waitForTimeout(900);
  await expect(field).toHaveValue("22");
});

test("settings: a failed save is in view on a short window", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1100, height: 700 });
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  await page.evaluate(() => {
    chrome.storage.sync.set = () => Promise.reject(new Error("rate"));
  });
  const field = page.getByRole("spinbutton", { name: "Short break" });
  await field.press("ArrowUp");
  await field.press("Tab");
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await expect(field).toHaveValue("5");
  await shot(page, "settings-save-failed-short");
});

test("settings: adding a site twice in one go stores it once", async ({
  context,
  extensionId,
  serviceWorker,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html#blocking`);
  const input = page.getByRole("textbox", { name: "Blocked sites" });
  for (const site of ["a.com", "b.com"]) {
    await input.fill(site);
    await input.evaluate((field) => {
      for (let presses = 0; presses < 2; presses++)
        field.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
    });
    await expect(input).toHaveValue("");
  }
  await expect
    .poll(async () => (await storedSettings(serviceWorker)).blocklist)
    .toEqual(["a.com", "b.com"]);
});
