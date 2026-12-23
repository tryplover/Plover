import { expect, shot, test } from "./fixtures";
import { seedHistory } from "./seed";

const DAY_MS = 86_400_000;

const PLANS = {
  free: { plan: "free", checkedAt: Date.now() },
  trial: {
    plan: "paid",
    checkedAt: Date.now(),
    trialEndsAt: Date.now() + 5 * DAY_MS,
  },
  pro: { plan: "paid", checkedAt: Date.now(), trialEndsAt: null },
} as const;

const TITLES = {
  free: "Plover Pro adds",
  trial: "Included in your trial",
  pro: "Included in Plover Pro",
} as const;

test("a new signed-in user finds Insights in the popup and History says what will appear", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Insights" }).click();
  await expect(
    popup.getByText("Finish your first focus block to see it here."),
  ).toBeVisible();
  await expect(
    popup.getByRole("button", { name: "See full history" }),
  ).toBeVisible();
  await shot(popup, "pro-discoverable-popup-new-user");

  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/task-history.html`);
  await expect(page.getByRole("tab", { name: "Insights" })).toBeVisible();
  await expect(
    page.getByText("Finish your first focus block to see it here."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Download CSV" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Download JSON" })).toHaveCount(
    0,
  );
  await shot(page, "pro-discoverable-history-empty");
});

for (const kind of ["free", "trial", "pro"] as const) {
  test(`Settings Plan lists what Pro includes and where (${kind})`, async ({
    context,
    extensionId,
    signIn,
    seed,
  }) => {
    await signIn();
    await seed({ plan: PLANS[kind] });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 1100 });
    await page.goto(`chrome-extension://${extensionId}/options.html#plan`);
    const list = page.getByRole("region", { name: TITLES[kind] });
    await expect(list).toBeVisible();
    for (const name of [
      "Unlimited blocked sites",
      "Any work-block length",
      "Stopwatch",
      "Timer presets",
      "Full Insights history",
    ])
      await expect(list.getByText(name, { exact: true })).toBeVisible();
    await expect(list.getByText("Timer · Stopwatch switch")).toBeVisible();
    await expect(
      list.getByRole("link", { name: "History · Insights" }),
    ).toBeVisible();
    const plan = page.locator("#plan");
    if (kind === "pro") {
      await expect(
        plan.getByRole("button", { name: "Manage plan" }),
      ).toBeVisible();
      await expect(plan.getByRole("button", { name: /Upgrade/ })).toHaveCount(
        0,
      );
    } else {
      const upgrade = plan.getByRole("button", { name: /Upgrade to Plover/ });
      await expect(upgrade).toHaveCSS("border-top-width", "0px");
      await expect(upgrade).toHaveCSS("font-size", "12px");
    }
    await shot(page, `pro-discoverable-plan-${kind}`);
  });
}

test("a Plan list link opens the Settings section it names", async ({
  context,
  extensionId,
  signIn,
}) => {
  await signIn();
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html#plan`);
  await page.getByRole("link", { name: "Settings · Focus" }).first().click();
  await expect(page).toHaveURL(/#focus$/);
  await expect(page.locator("#focus")).toBeVisible();
});

for (const kind of ["free", "pro"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`screenshots: History with data and Plan on ${kind}, ${theme}`, async ({
      context,
      extensionId,
      signIn,
      seed,
    }) => {
      await signIn();
      await seed({ ...seedHistory(Date.now()), plan: PLANS[kind] });
      const page = await context.newPage();
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: 1280, height: 1100 });
      await page.goto(`chrome-extension://${extensionId}/task-history.html`);
      await page.getByRole("tab", { name: "Insights" }).click();
      await expect(page.getByRole("tab", { name: "Insights" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await shot(page, `pro-discoverable-history-${kind}-${theme}`);
      await page.goto(`chrome-extension://${extensionId}/options.html#plan`);
      await shot(page, `pro-discoverable-plan-${kind}-${theme}`);
    });
  }
}
