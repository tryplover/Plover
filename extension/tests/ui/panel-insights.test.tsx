// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_LOCAL } from "@/shared/storage";
import { InsightsView } from "@/ui/components/PanelInsightsView";
import { makeSession } from "../support/factories";

const TUESDAY = new Date(2026, 8, 15, 10).getTime();
const dayAt = (day: number) => new Date(2026, 8, day, 9).getTime();

function weekStrip(now: number) {
  const html = renderToStaticMarkup(
    <InsightsView
      ctx={{
        now,
        local: {
          ...DEFAULT_LOCAL,
          sessions: [12, 13, 14, 15].map((day) =>
            makeSession({ startedAt: dayAt(day) }),
          ),
        },
      }}
    />,
  );
  const view = document.createElement("div");
  view.innerHTML = html;
  const days = Array.from(view.querySelectorAll(".plover-week-strip li"));
  return {
    days: days.map((day) => day.querySelector(".plover-sr")?.textContent),
    today: days.findIndex((day) => day.getAttribute("aria-current") === "date"),
    totals: Array.from(
      view.querySelectorAll(".plover-insights-value"),
      (total) => total.textContent,
    ),
  };
}

describe("InsightsView", () => {
  it("draws the same Monday to Sunday week the total counts", () => {
    const strip = weekStrip(TUESDAY);
    expect(strip.totals).toEqual(["25 m", "50 m"]);
    expect(strip.days).toEqual([
      "25 m",
      "25 m",
      ...Array.from({ length: 5 }, () => "Not yet"),
    ]);
    expect(strip.today).toBe(1);
  });

  it("fills every day by Sunday", () => {
    const strip = weekStrip(dayAt(20) + 60_000);
    expect(strip.days).toEqual([
      "25 m",
      "25 m",
      ...Array.from({ length: 5 }, () => "0 m"),
    ]);
    expect(strip.today).toBe(6);
  });
});
