import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";

test("welcome walks account, block distractions and pin", async ({
  context,
  extensionId,
  serviceWorker,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);

  await expect(page.getByRole("group", { name: "Step 1 of 4" })).toBeAttached();
  await expect(
    page.getByRole("heading", { name: "Hi, I'm Plover." }),
  ).toBeVisible();
  await expect(page.locator(".welcome-buddy img")).toHaveAttribute(
    "src",
    /\/sandy\//,
  );
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page.getByRole("group", { name: "Step 2 of 4" })).toBeAttached();
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();

  await seed({ needsSignIn: false });
  await expect(
    page.getByRole("heading", { name: "You're signed in." }),
  ).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("group", { name: "Step 2 of 4" })).toBeAttached();
  await page.getByRole("button", { name: "Choose distractions" }).click();
  await expect(
    page.getByRole("heading", { name: "What pulls you off track?" }),
  ).toBeVisible();
  await expect(page.getByRole("group", { name: "Step 3 of 4" })).toBeAttached();
  await expect(
    page.getByRole("button", { name: "Skip for now" }),
  ).toBeVisible();

  const status = page.getByRole("status").filter({ hasText: /sites? added/ });
  await expect(status).toHaveText("No sites added yet");
  await page.getByRole("button", { name: "YouTube" }).click();
  await page.getByRole("button", { name: "Reddit" }).click();
  await page.getByLabel("Add another site").fill("example.org");
  await page.getByLabel("Add another site").press("Enter");
  await expect(status).toHaveText("3 sites added");
  await expect(page.getByRole("button", { name: "YouTube" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "example.org" }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Reddit" }).click();
  await expect(status).toHaveText("2 sites added");

  await expect
    .poll(() =>
      serviceWorker.evaluate(async () => {
        const all = await chrome.storage.sync.get(null);
        return Object.values(all).flatMap(
          (value) => (value as { blocklist?: string[] }).blocklist ?? [],
        );
      }),
    )
    .toEqual(["youtube.com", "example.org"]);

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Pin me so I'm one click away" }),
  ).toBeVisible();
  await expect(page.getByRole("group", { name: "Step 4 of 4" })).toBeAttached();
  await expect(page.locator(".welcome-step")).toHaveCount(1);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(
    page.getByRole("heading", { name: "What pulls you off track?" }),
  ).toBeVisible();
  await expect(page.locator(".welcome-step")).toHaveCount(1);
});

test("signing in elsewhere does not skip the signed-in step", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();

  await seed({ needsSignIn: false });
  await expect(
    page.getByRole("heading", { name: "You're signed in." }),
  ).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(
    page.getByRole("heading", { name: "You're signed in." }),
  ).toBeVisible();
  await expect(page.getByRole("group", { name: "Step 2 of 4" })).toBeAttached();
});

test("an already signed-in user still sees the intro first", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: false });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  await expect(page.getByRole("group", { name: "Step 1 of 4" })).toBeAttached();
  await expect(
    page.getByRole("heading", { name: "Hi, I'm Plover." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(
    page.getByRole("heading", { name: "You're signed in." }),
  ).toBeVisible();
  await expect(page.locator(".welcome-step")).toHaveCount(1);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(
    page.getByRole("heading", { name: "Hi, I'm Plover." }),
  ).toBeVisible();
});

async function openPinStep(
  context: BrowserContext,
  extensionId: string,
  pinned: boolean,
) {
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript((isOnToolbar) => {
    const listeners: (() => void)[] = [];
    const state = { isOnToolbar };
    Object.assign(chrome.action, {
      getUserSettings: () => Promise.resolve({ ...state }),
    });
    chrome.action.onUserSettingsChanged.addListener = (listener) => {
      listeners.push(listener as () => void);
    };
    window.addEventListener("test-pin", () => {
      state.isOnToolbar = true;
      listeners.forEach((listener) => listener());
    });
  }, pinned);
  await page.goto(`chrome-extension://${extensionId}/welcome.html`);
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Choose distractions" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(
    page.getByRole("heading", { name: "Pin me so I'm one click away" }),
  ).toBeVisible();
  return page;
}

const pinNow = (page: Page) =>
  page.evaluate(() => window.dispatchEvent(new Event("test-pin")));

for (const moment of ["flight", "menu"] as const) {
  test(`pinning during the ${moment} ends the pin demo`, async ({
    context,
    extensionId,
    signIn,
  }) => {
    await signIn();
    const page = await openPinStep(context, extensionId, false);
    const flier = page.locator(".welcome-flier");
    const menu = page.locator(".welcome-xmenu");
    await expect(moment === "flight" ? flier : menu).toBeVisible();
    await pinNow(page);
    await expect(page.getByText("You pinned me.")).toBeVisible();
    const soon = { timeout: 250 };
    await expect(flier).toHaveCount(0, soon);
    await expect(menu).toBeHidden(soon);
    await expect(page.locator(".welcome-buddy")).toBeVisible(soon);
  });
}

test("the pin demo does not play for someone who already pinned Plover", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await openPinStep(context, extensionId, true);
  await expect(page.getByText("You pinned me.")).toBeVisible();
  const showsDemo = () =>
    page.locator(".welcome-flier, .welcome-xmenu:visible").count();
  for (let looks = 0; looks < 12; looks++) {
    expect(await showsDemo()).toBe(0);
    await page.waitForTimeout(100);
  }
  await expect(page.locator(".welcome-buddy")).toBeVisible();
});

test("the flying bird lands at once when the window is resized", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await openPinStep(context, extensionId, false);
  await page.evaluate(() => {
    const now = window as unknown as { landedAfter?: number };
    new MutationObserver(() => {
      if (!document.querySelector(".welcome-flier") || now.landedAfter) return;
      const start = performance.now();
      window.dispatchEvent(new Event("resize"));
      const check = () => {
        if (document.querySelector(".welcome-flier"))
          requestAnimationFrame(check);
        else now.landedAfter = performance.now() - start;
      };
      requestAnimationFrame(check);
    }).observe(document.body, { childList: true });
  });
  await page.waitForFunction(
    () => (window as unknown as { landedAfter?: number }).landedAfter,
  );
  expect(
    await page.evaluate(
      () => (window as unknown as { landedAfter: number }).landedAfter,
    ),
  ).toBeLessThan(400);
  await expect(page.locator(".welcome-xmenu")).toBeVisible();
});
