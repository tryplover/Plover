// @vitest-environment jsdom
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCAL } from "@/shared/storage";
import type { LocalState } from "@/shared/types";
import type { PanelView } from "@/ui/components/NavBar";
import {
  usePanelAnnouncer,
  type PanelAnnouncer,
} from "@/ui/components/usePanelAnnouncer";
import { makeTask } from "../support/factories";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const RESTORED: LocalState = {
  ...DEFAULT_LOCAL,
  tasks: [makeTask({ id: "t1" })],
};

let announcer: PanelAnnouncer;

function Probe({ local, view }: { local: LocalState; view: PanelView }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const current = usePanelAnnouncer(local, view, panelRef);
  return (
    <div
      ref={(element) => {
        panelRef.current = element;
        announcer = current;
      }}
    >
      {view === "tasks" && <button data-focus-target="resume-t1">Start</button>}
    </div>
  );
}

function renderProbe() {
  const root = createRoot(
    document.body.appendChild(document.createElement("div")),
  );
  return (local: LocalState, view: PanelView) => {
    act(() => root.render(<Probe local={local} view={view} />));
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("requestFocus", () => {
  it("waits for its target when the state changes first", () => {
    const render = renderProbe();
    render(DEFAULT_LOCAL, "now");
    act(() => announcer.requestFocus("resume-t1"));
    render(RESTORED, "now");
    render(RESTORED, "tasks");
    expect(document.activeElement).toBe(document.querySelector("button"));
  });

  it("does not take focus long after it was asked for", () => {
    const render = renderProbe();
    render(DEFAULT_LOCAL, "now");
    act(() => announcer.requestFocus("resume-t1"));
    vi.advanceTimersByTime(2000);
    render(RESTORED, "tasks");
    expect(document.activeElement).toBe(document.body);
  });
});
