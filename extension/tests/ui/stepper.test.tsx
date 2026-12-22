// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { Stepper } from "@/ui/components/Stepper";

function Minutes() {
  const [value, setValue] = useState(5);
  return (
    <>
      <label htmlFor="minutes">Minutes</label>
      <Stepper
        inputId="minutes"
        label="Minutes"
        unit="min"
        value={value}
        min={1}
        max={15}
        onChange={setValue}
      />
    </>
  );
}

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

function renderField(): HTMLInputElement {
  const host = document.body.appendChild(document.createElement("div"));
  act(() => {
    createRoot(host).render(<Minutes />);
  });
  const field = host.querySelector("input");
  if (!field) throw new Error("no field");
  return field;
}

function type(field: HTMLInputElement, text: string) {
  act(() => {
    // React ignores a value set through its own tracked property.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set?.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Stepper", () => {
  it.each([
    ["10", "ArrowUp", "11"],
    ["10", "ArrowDown", "9"],
    ["3", "Home", "1"],
    ["3", "End", "15"],
    ["99", "ArrowUp", "15"],
    ["", "ArrowDown", "1"],
  ])("after typing %j, %s gives %s", (typed, key, expected) => {
    const field = renderField();
    type(field, typed);
    act(() => {
      field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    });
    expect(field.value).toBe(expected);
    expect(field.getAttribute("aria-valuenow")).toBe(expected);
    act(() => {
      field.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(field.value).toBe(expected);
  });
});
