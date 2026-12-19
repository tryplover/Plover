import { expect, test } from "./fixtures";

test("sign-in fields keep their names after entry and switching to create account", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(
    popup.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  const email = popup.getByLabel("Email", { exact: true });
  const password = popup.getByLabel("Password", { exact: true });
  await email.fill("reader@example.com");
  await password.fill("example-only");
  await expect(email).toHaveAccessibleName("Email");
  await expect(password).toHaveAccessibleName("Password");
  await expect(password).toHaveAttribute("autocomplete", "current-password");

  await popup.getByRole("tab", { name: "Create account" }).click();
  await expect(
    popup.getByRole("heading", { name: "Hi, I'm Plover" }),
  ).toBeVisible();
  await expect(
    popup.getByRole("button", { name: "Create account" }),
  ).toBeVisible();
  await expect(password).toHaveAttribute("autocomplete", "new-password");
  await expect(email).toHaveAccessibleName("Email");
  await expect(password).toHaveAccessibleName("Password");
  await expect(email).toHaveValue("reader@example.com");

  await popup.getByRole("tab", { name: "Create account" }).press("ArrowRight");
  await expect(popup.getByRole("tab", { name: "Sign in" })).toBeFocused();
  await expect(popup.getByRole("tab", { name: "Sign in" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("forgot password opens a reset form with the email kept and returns", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);

  await popup.getByLabel("Email", { exact: true }).fill("reader@example.com");
  await popup.getByRole("button", { name: "Forgot password?" }).click();
  await expect(
    popup.getByRole("heading", { name: "Reset your password" }),
  ).toBeVisible();
  await expect(popup.getByLabel("Email", { exact: true })).toHaveValue(
    "reader@example.com",
  );
  await expect(
    popup.getByRole("button", { name: "Send reset link" }),
  ).toBeVisible();
  await expect(popup.getByLabel("Password", { exact: true })).toHaveCount(0);

  await popup.getByRole("button", { name: "Back to sign in" }).click();
  await expect(popup.getByLabel("Password", { exact: true })).toBeVisible();
});
