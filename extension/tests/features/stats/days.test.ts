import { describe, expect, it } from "vitest";
import { addDays, startOfDay, startOfWeek } from "@/features/stats/days";

const noon = new Date(2026, 11, 16, 12, 30).getTime();

describe("startOfDay", () => {
  it("returns local midnight", () => {
    expect(startOfDay(noon)).toBe(new Date(2026, 11, 16).getTime());
  });
});

describe("addDays", () => {
  it("moves by local calendar days to local midnight", () => {
    expect(addDays(noon, 0)).toBe(new Date(2026, 11, 16).getTime());
    expect(addDays(noon, -7)).toBe(new Date(2026, 11, 9).getTime());
    expect(addDays(noon, 1)).toBe(new Date(2026, 11, 17).getTime());
  });

  it("crosses month and year boundaries", () => {
    const newYear = new Date(2027, 0, 2, 8).getTime();
    expect(addDays(newYear, -2)).toBe(new Date(2026, 11, 31).getTime());
  });
});

describe("startOfWeek", () => {
  it("returns the Monday on or before the day", () => {
    const monday = new Date(2026, 11, 14).getTime();
    expect(startOfWeek(noon)).toBe(monday);
    expect(startOfWeek(monday)).toBe(monday);
    expect(startOfWeek(new Date(2026, 11, 20, 23).getTime())).toBe(monday);
  });
});
