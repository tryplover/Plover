import { expect, shot, test } from "./fixtures";

test("signup replaces the form, gates resend and keeps only the email on return", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 380, height: 600 });
  await popup.clock.install();
  await popup.addInitScript(() => {
    chrome.permissions.contains = () => Promise.resolve(false);
  });
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("tab", { name: "Create account" }).click();
  await popup.evaluate(() => {
    const original = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = new Proxy(original, {
      apply(target, receiver, args: unknown[]) {
        const [command] = args;
        if (command && typeof command === "object" && "type" in command) {
          if (command.type === "auth/password") {
            return Promise.resolve({ ok: true, data: { confirmEmail: true } });
          }
          if (command.type === "auth/resendConfirmation") {
            document.body.dataset.resend = JSON.stringify(command);
            return Promise.resolve({ ok: true });
          }
        }
        return Reflect.apply(target, receiver, args);
      },
    });
  });
  const recipient = "reader@example.com";
  const email = popup.getByLabel("Email", { exact: true });
  const password = popup.getByLabel("Password", { exact: true });
  await email.fill(recipient);
  await password.fill("example-only");
  const create = popup.getByRole("button", { name: "Create account" });
  await expect(create).toBeInViewport({ ratio: 1 });
  await create.click();
  await expect(
    popup.getByRole("heading", { name: "Check your email" }),
  ).toBeInViewport({ ratio: 1 });
  await expect(password).toHaveCount(0);
  await expect(popup.locator(".signin")).toContainText(recipient);
  await expect(popup.locator(".signin")).toContainText("noreply@tryplover.com");
  const resend = popup.getByRole("button", { name: /Resend email/i });
  await expect(resend).toBeDisabled();
  const back = popup.getByRole("button", { name: "Back to sign in" });
  await expect(back).toBeInViewport({ ratio: 1 });
  for (const colorScheme of ["light", "dark"] as const) {
    await popup.emulateMedia({ colorScheme });
    await shot(popup, `confirm-email-${colorScheme}`);
  }
  await popup.clock.fastForward(61000);
  await resend.click();
  await expect(resend).toBeDisabled();
  expect(
    await popup.evaluate(() =>
      JSON.parse(document.body.dataset.resend ?? "null"),
    ),
  ).toEqual({
    type: "auth/resendConfirmation",
    email: recipient,
  });
  await back.click();
  await expect(popup.getByRole("tab", { name: "Sign in" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(email).toHaveValue(recipient);
  await expect(password).toHaveValue("");
});
