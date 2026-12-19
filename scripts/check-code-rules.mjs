import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SOURCE_FILES = /\.(ts|tsx|mts|js|jsx|mjs)$/;
const OWN_FILES = new Set(["scripts/check-code-rules.mjs", "scripts/check-code-rules.test.mjs"]);
const BASELINE_FILE = "scripts/code-rules-baseline.json";

const BANNED = [
  { pattern: /@ts-(ignore|nocheck|expect-error)\b/, message: "TypeScript suppression: fix the type instead" },
  { pattern: /\bas\s+any\b/, message: "`as any`: parse into a real type (see docs/engineering-principles.md)" },
  { pattern: /eslint-disable(?!.*\s--\s+\S)/, message: "eslint-disable without a reason: add `-- why` after the rule" },
  { pattern: /`file:\/\/\$\{/, message: "`file://` built from a path: use pathToFileURL(path).href, which handles Windows paths and spaces" },
];

const RATCHETS = [
  { name: "as-unknown-as", pattern: /\bas\s+unknown\s+as\b/, message: "`as unknown as`: parse into a real type or narrow it; do not add more" },
  {
    name: "unparsed-json",
    pattern: /(?:(?<!\bsql)\.json\(|JSON\.parse\().*\)\s+as\s+(?!unknown\s*[;,)])/,
    paths: /^extension\/src\//,
    message: "`as` on `.json()` or `JSON.parse` in source: parse it with zod; do not add more",
  },
  {
    name: "real-clock-test",
    pattern: /setTimeout\(\s*(?:\(\)\s*=>\s*(?:resolve|res|r|done)\b|[A-Za-z_]\w*\s*,\s*\d)|(?<!new Date\()(?:Date|performance)\.now\(\)\s*-\s*(?![A-Z][A-Z0-9_]*\b)[A-Za-z_]/,
    paths: /^extension\/tests\/.*\.test\.tsx?$/,
    message: "real-clock sleep or `Date.now() -` duration in a unit test: use fake timers or an injected clock; do not add more",
  },
];

const appliesTo = (rule, path) => !rule.paths || rule.paths.test(path);

function countMatches(rule, text) {
  if (rule.multiline) return [...text.matchAll(rule.pattern)].length;
  return text.split("\n").filter((line) => rule.pattern.test(line)).length;
}

export function countRatchets(text, path = "") {
  return Object.fromEntries(
    RATCHETS.map((rule) => [
      rule.name,
      appliesTo(rule, path) ? countMatches(rule, text) : 0,
    ]),
  );
}

export function ratchetViolations(path, counts, baseline) {
  return RATCHETS.flatMap((rule) => {
    const allowed = baseline[rule.name]?.[path] ?? 0;
    return counts[rule.name] > allowed
      ? [`${path}: ${counts[rule.name]} ${rule.message} (baseline ${allowed})`]
      : [];
  });
}

function readBaseline() {
  return existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, "utf8")) : {};
}

function writeBaseline(files) {
  const baseline = Object.fromEntries(RATCHETS.map((rule) => [rule.name, {}]));
  for (const [path, counts] of files) {
    for (const rule of RATCHETS) if (counts[rule.name] > 0) baseline[rule.name][path] = counts[rule.name];
  }
  writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`);
}

export function findViolations(path, text) {
  return text.split("\n").flatMap((line, index) =>
    BANNED.filter((rule) => rule.pattern.test(line)).map((rule) => `${path}:${index + 1}: ${rule.message}`),
  );
}

function trackedSourceFiles() {
  const listing = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return listing.split("\0").filter((path) => SOURCE_FILES.test(path) && !OWN_FILES.has(path) && existsSync(path));
}

function main() {
  const files = trackedSourceFiles().map((path) => [path, readFileSync(path, "utf8")]);
  if (process.argv.includes("--update-baseline")) {
    writeBaseline(files.map(([path, text]) => [path, countRatchets(text, path)]));
    return;
  }
  const baseline = readBaseline();
  const violations = files.flatMap(([path, text]) => [
    ...findViolations(path, text),
    ...ratchetViolations(path, countRatchets(text, path), baseline),
  ]);
  if (violations.length === 0) return;
  console.error(violations.join("\n"));
  console.error(`\n${violations.length} code rule violation(s). See docs/engineering-principles.md.`);
  process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
