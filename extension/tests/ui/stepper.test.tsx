// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveOutcome } from "@/ui/hooks/useSaveSettings";
import { Stepper } from "@/ui/components/Stepper";

const save = vi.fn<(amount: number) => Promise<SaveOutcome>>(() =>
  Promise.resolve("saved"),
);

function Minutes() {
  const [value, setValue] = useState(5);
  const change = async (amount: number) => {
    const outcome = await save(amount);
    if (outcome === "saved") setValue(amount);
    return outcome;
  };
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
        onChange={change}
      />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  save.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

let root: Root;

const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const press = (field: HTMLInputElement, key: string) =>
  act(() => {
    field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
const leave = (field: HTMLInputElement) =>
  act(async () => {
    field.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  });

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

function renderField(): HTMLInputElement {
  const host = document.body.appendChild(document.createElement("div"));
  act(() => {
    root = createRoot(host);
    root.render(<Minutes />);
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
  ])("after typing %j, %s gives %s", async (typed, key, expected) => {
    const field = renderField();
    type(field, typed);
    press(field, key);
    expect(field.value).toBe(expected);
    expect(field.getAttribute("aria-valuenow")).toBe(expected);
    await leave(field);
    expect(field.value).toBe(expected);
  });

  it("saves a typed number shortly after typing stops, without leaving the field", async () => {
    const field = renderField();
    type(field, "1");
    type(field, "12");
    expect(save).not.toHaveBeenCalled();
    await wait(600);
    expect(save.mock.calls).toEqual([[12]]);
    expect(field.value).toBe("12");
  });

  it("does not save an empty or out-of-range number until the field is left", async () => {
    const field = renderField();
    type(field, "1");
    type(field, "");
    await wait(600);
    type(field, "99");
    await wait(600);
    expect(save).not.toHaveBeenCalled();
    await leave(field);
    expect(save.mock.calls).toEqual([[15]]);
  });

  it("saves a held arrow key once, with the last number", async () => {
    const field = renderField();
    for (let count = 0; count < 50; count++) press(field, "ArrowUp");
    press(field, "ArrowDown");
    expect(field.value).toBe("14");
    await wait(600);
    expect(save.mock.calls).toEqual([[14]]);
  });

  it("saves at once when the page is hidden or the field goes away", async () => {
    const field = renderField();
    press(field, "ArrowUp");
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(save.mock.calls).toEqual([[6]]);
    vi.restoreAllMocks();
    save.mockImplementation(() => Promise.resolve("saved"));
    press(field, "ArrowUp");
    act(() => root.render(null));
    expect(save.mock.lastCall).toEqual([7]);
  });

  it("goes back to the stored number when the save fails", async () => {
    save.mockResolvedValueOnce("failed");
    const field = renderField();
    press(field, "ArrowUp");
    await wait(600);
    expect(field.value).toBe("5");
  });

  it.each([
    ["9", "99", 15],
    ["9", "", 1],
  ])(
    "typing %s then '%s' saves what the field ends on",
    async (first, then, kept) => {
      const field = renderField();
      type(field, first);
      type(field, then);
      await leave(field);
      expect(field.value).toBe(String(kept));
      expect(save.mock.calls).toEqual([[kept]]);
    },
  );
});
