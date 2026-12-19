import assert from "node:assert/strict";
import { test } from "node:test";
import { countRatchets, findViolations, ratchetViolations } from "./check-code-rules.mjs";

const flagged = (line) => findViolations("a.ts", line).length;

test("flags suppressions and any-casts", () => {
  assert.equal(flagged("// @ts-ignore"), 1);
  assert.equal(flagged("// @ts-expect-error nope"), 1);
  assert.equal(flagged("const x = value as any;"), 1);
  assert.equal(flagged("// eslint-disable-next-line no-control-regex"), 1);
});

test("allows an eslint-disable with a reason and ordinary code", () => {
  assert.equal(flagged("// eslint-disable-next-line no-control-regex -- strips control characters"), 0);
  assert.equal(flagged("const company = value as Company;"), 0);
  assert.equal(flagged("const anyone = 1;"), 0);
});

test("flags a file URL built by hand from a path", () => {
  assert.equal(flagged("if (import.meta.url === `file://${process.argv[1]}`) main();"), 1);
  assert.equal(flagged("if (import.meta.url === pathToFileURL(process.argv[1]).href) main();"), 0);
  assert.equal(flagged('expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);'), 0);
});

test("counts `as unknown as` casts per file", () => {
  assert.equal(countRatchets("const a = b as unknown as C;\nconst d = e as unknown as F;")["as-unknown-as"], 2);
  assert.equal(countRatchets("const a = b as Company;")["as-unknown-as"], 0);
});

test("a file may keep its baseline count but not exceed it", () => {
  const baseline = { "as-unknown-as": { "a.ts": 2 } };
  assert.equal(ratchetViolations("a.ts", { "as-unknown-as": 2 }, baseline).length, 0);
  assert.equal(ratchetViolations("a.ts", { "as-unknown-as": 1 }, baseline).length, 0);
  assert.equal(ratchetViolations("a.ts", { "as-unknown-as": 3 }, baseline).length, 1);
  assert.equal(ratchetViolations("new.ts", { "as-unknown-as": 1 }, baseline).length, 1);
});

test("counts unparsed JSON casts in extension source, not tests", () => {
  const json = (line, path = "extension/src/features/x.ts") => countRatchets(line, path)["unparsed-json"];
  assert.equal(json("const body = (await response.json()) as CalendarEvents;"), 1);
  assert.equal(json('const v = JSON.parse(raw ?? "null") as Last | null;'), 1);
  assert.equal(json("const body = (await response.json().catch(() => null)) as { id?: unknown } | null;"), 1);
  assert.equal(json("const body = parseEvents(await response.json());"), 0);
  assert.equal(json("const raw = JSON.parse(text) as unknown;"), 0);
  assert.equal(json("const raw = JSON.parse(text) as unknown as Row;"), 1);
  assert.equal(json("const body = (await response.json()) as Row;", "extension/tests/x.test.ts"), 0);
  assert.equal(json("const body = (await response.json()) as Row;", "extension/tests/e2e/x.spec.ts"), 0);
});

test("counts real-clock sleeps and Date.now() duration asserts in unit tests only", () => {
  const clock = (line, path = "extension/tests/features/x.test.ts") => countRatchets(line, path)["real-clock-test"];
  assert.equal(clock("await new Promise((resolve) => setTimeout(resolve, 20));"), 1);
  assert.equal(clock("const tick = () => new Promise((r) => setTimeout(r, 10));", "extension/tests/ui/x.test.tsx"), 1);
  assert.equal(clock("setTimeout(() => resolve(inner(url, init)), 0);"), 1);
  assert.equal(clock("expect(Date.now() - started).toBeLessThan(50);"), 1);
  assert.equal(clock("expect(performance.now() - t0).toBeLessThan(50);"), 1);
  assert.equal(clock("posted_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),"), 0);
  assert.equal(clock("const t = Date.now() - LIVE_MS - 1000;"), 0);
  assert.equal(clock("setTimeout(() => controller.abort(), 0);"), 0);
  assert.equal(clock("vi.advanceTimersByTime(20);"), 0);
  assert.equal(clock("await new Promise((resolve) => setTimeout(resolve, 20));", "extension/tests/e2e/x.spec.ts"), 0);
  assert.equal(clock("await new Promise((resolve) => setTimeout(resolve, 20));", "extension/src/x.ts"), 0);
});
