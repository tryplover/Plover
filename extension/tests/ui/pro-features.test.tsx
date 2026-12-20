import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Presets } from "@/entrypoints/options/Presets";
import { StopwatchControls } from "@/ui/components/StopwatchControls";

const preset = {
  id: "p1",
  name: "Deep work",
  config: {
    workMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    blocksPerLongBreak: 2,
  },
};

const stopwatch = (canStart: boolean) =>
  renderToStaticMarkup(
    <StopwatchControls tasks={[]} watch={null} now={0} canStart={canStart} />,
  );

const presets = (canUse: boolean) =>
  renderToStaticMarkup(
    <Presets items={[preset]} idle={true} canUse={canUse} />,
  );

describe("Stopwatch mode", () => {
  it("on Free explains the stopwatch is Pro instead of offering Start", () => {
    const html = stopwatch(false);
    expect(html).toContain("The stopwatch is part of Plover Pro.");
    expect(html).toContain(">Upgrade</button>");
    expect(html).not.toContain("Start stopwatch");
  });

  it("on Pro offers Start with no upgrade note", () => {
    const html = stopwatch(true);
    expect(html).toContain("Start stopwatch");
    expect(html).not.toContain("Upgrade");
  });
});

describe("Settings timer presets", () => {
  it("on Free replace the form and list with the upgrade note", () => {
    const html = presets(false);
    expect(html).toContain("Timer presets are part of Plover Pro.");
    expect(html).not.toContain("Preset name");
    expect(html).not.toContain("Deep work");
  });

  it("on Pro show the form and the saved presets", () => {
    const html = presets(true);
    expect(html).toContain("Preset name");
    expect(html).toContain("Deep work");
    expect(html).not.toContain("Upgrade");
  });
});
