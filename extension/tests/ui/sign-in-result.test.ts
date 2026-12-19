import { describe, expect, it } from "vitest";
import { needsEmailConfirmation } from "@/ui/components/sign-in-result";

describe("needsEmailConfirmation", () => {
  it("is true only when the worker asked for email confirmation", () => {
    expect(needsEmailConfirmation({ confirmEmail: true })).toBe(true);
  });

  it("is false for missing, malformed or negative data", () => {
    expect(needsEmailConfirmation(undefined)).toBe(false);
    expect(needsEmailConfirmation(null)).toBe(false);
    expect(needsEmailConfirmation("confirmEmail")).toBe(false);
    expect(needsEmailConfirmation({})).toBe(false);
    expect(needsEmailConfirmation({ confirmEmail: "yes" })).toBe(false);
    expect(needsEmailConfirmation({ confirmEmail: false })).toBe(false);
  });
});
