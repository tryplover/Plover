// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SignInStep } from "@/entrypoints/welcome/steps";

vi.mock("@/ui/components/SignIn", () => ({
  SignIn: () => <div>sign-in form</div>,
}));

const host = document.createElement("div");
let root: Root;
const onNext = vi.fn();

function render(needsSignIn: boolean) {
  act(() =>
    root.render(<SignInStep needsSignIn={needsSignIn} onNext={onNext} />),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onNext.mockClear();
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("stays on the signed-in state after a sign-in finishes in another tab", () => {
  render(true);
  render(false);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(onNext).not.toHaveBeenCalled();
  expect(host.textContent).toContain("You're signed in.");
});

it("moves on only when the user presses Choose distractions", () => {
  render(false);
  const button = host.querySelector("button");
  expect(button?.textContent).toBe("Choose distractions");
  act(() => button?.click());
  expect(onNext).toHaveBeenCalledTimes(1);
});
