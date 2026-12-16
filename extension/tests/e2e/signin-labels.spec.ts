import { expect, test } from "./fixtures";

test("sign-in fields keep their names after entry and switching to sign-up", async ({
  context,
  extensionId,
  seed,
}) => {
  await seed({ needsSignIn: true });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByRole("button", { name: "Or sign in here" }).click();

  const email = popup.getByLabel("Email", { exact: true });
  const password = popup.getByLabel("Password", { exact: true });
  await email.fill("reader@example.com");
  await password.fill("example-only");
  await expect(email).toHaveAccessibleName("Email");
  await expect(password).toHaveAccessibleName("Password");
  await popup.getByRole("button", { name: "Create an account" }).click();
  await expect(password).toHaveAttribute("autocomplete", "new-password");
  await expect(email).toHaveAccessibleName("Email");
  await expect(password).toHaveAccessibleName("Password");
});
