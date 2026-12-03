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
  await shot(p, "blocked-1-site");
  await serviceWorker.evaluate(() =>
    chrome.storage.local.set({ blockingOn: false }),
  );
  const link = p.getByRole("link", { name: "Continue to news.example.com" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", target);
  await shot(p, "blocked-2-continue");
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
      blockingOn: true,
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
  const p = await context.newPage();
  await p.goto(`chrome-extension://${extensionId}/blocked.html#${target}`);
  await expect(
    p.getByText("You were on: Write the essay · Draft the hook"),
  ).toBeVisible();
  await expect(p.getByRole("button", { name: "Back to work" })).toBeVisible();
  await p.getByRole("button", { name: "End focus early" }).click();
  await expect(p.getByRole("button", { name: "Keep going" })).toBeFocused();
  await p.getByRole("button", { name: "Keep going" }).click();
  await expect(
    p.getByRole("button", { name: "End focus early" }),
  ).toBeFocused();
  const on = () =>
    serviceWorker.evaluate(async () => {
      const r = await chrome.storage.local.get("focus");
      return (r.focus as { on: boolean }).on;
    });
  expect(await on()).toBe(true);
  await p.getByRole("button", { name: "End focus early" }).click();
  await p.getByRole("button", { name: "End focus", exact: true }).click();
  await expect.poll(on).toBe(false);
});
