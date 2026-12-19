import { describe, expect, it } from "vitest";
import {
  isRecord,
  parseArray,
  parseBoolean,
  parseNullable,
  parseNumber,
  parseNumberRecord,
  parseObject,
  parseOneOf,
  parseOptional,
  parseString,
} from "@/shared/parse";

describe("scalar parsers", () => {
  it("accept their own type and reject the rest", () => {
    expect(parseString("a")).toBe("a");
    expect(parseString(1)).toBeUndefined();
    expect(parseNumber(3)).toBe(3);
    expect(parseNumber("3")).toBeUndefined();
    expect(parseNumber(Number.NaN)).toBeUndefined();
    expect(parseNumber(Infinity)).toBeUndefined();
    expect(parseBoolean(false)).toBe(false);
    expect(parseBoolean(0)).toBeUndefined();
  });

  it("isRecord rejects null and arrays", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([])).toBe(false);
  });

  it("parseNullable keeps null and parses the rest", () => {
    expect(parseNullable(parseNumber)(null)).toBeNull();
    expect(parseNullable(parseNumber)(2)).toBe(2);
    expect(parseNullable(parseNumber)("2")).toBeUndefined();
  });

  it("parseOneOf accepts only listed values", () => {
    const parse = parseOneOf<"a" | "b">({ a: true, b: true });
    expect(parse("a")).toBe("a");
    expect(parse("c")).toBeUndefined();
    expect(parse("toString")).toBeUndefined();
    expect(parse(undefined)).toBeUndefined();
  });
});

describe("parseArray", () => {
  it("rejects a non-array and drops malformed items", () => {
    const parse = parseArray(parseNumber);
    expect(parse("x")).toBeUndefined();
    expect(parse([1, "2", null, 3])).toEqual([1, 3]);
  });
});

describe("parseNumberRecord", () => {
  it("keeps numeric entries only", () => {
    expect(parseNumberRecord({ a: 1, b: "x" })).toEqual({ a: 1 });
    expect(parseNumberRecord([1])).toBeUndefined();
  });
});

describe("parseObject", () => {
  const parse = parseObject<{ id: string; count: number; note?: string }>(
    { id: parseString, count: parseNumber, note: parseOptional(parseString) },
    { count: 7 },
  );

  it("parses required and optional fields", () => {
    expect(parse({ id: "a", count: 1 })).toEqual({ id: "a", count: 1 });
    expect(parse({ id: "a", count: 1, note: "n" })).toEqual({
      id: "a",
      count: 1,
      note: "n",
    });
  });

  it("fills a missing or wrong-typed field from its default", () => {
    expect(parse({ id: "a" })).toEqual({ id: "a", count: 7 });
    expect(parse({ id: "a", count: "x" })).toEqual({ id: "a", count: 7 });
  });

  it("drops a wrong-typed optional field and keeps the object", () => {
    expect(parse({ id: "a", count: 1, note: 5 })).toEqual({
      id: "a",
      count: 1,
    });
  });

  it("rejects a missing identity field and non-objects", () => {
    expect(parse({ count: 1 })).toBeUndefined();
    expect(parse({ id: 3, count: 1 })).toBeUndefined();
    expect(parse(null)).toBeUndefined();
    expect(parse("a")).toBeUndefined();
  });

  it("drops unknown fields", () => {
    expect(parse({ id: "a", count: 1, extra: 1 })).toEqual({
      id: "a",
      count: 1,
    });
  });
});
