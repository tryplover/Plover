---
name: tdd
description: Fix a bug test-first when it has a cheap local test target. Use when fixing a bug in extension/src where one focused unit or component test can reproduce it; skip when the only test path is browser or live-service heavy.
---

# Fix a bug test-first

Make the broken behavior executable before changing production code. The goal is one focused regression test that
fails before the fix and passes after it. Our repo rule is the same: a bug fix ships with a test that fails without it.

If the only test path needs broad harness setup, brittle mocks, a live Google or Supabase call, production-only state or large fixture
churn, skip the new test and use the closest check instead (a targeted script, a `pnpm e2e` run, a log assertion).
Prefer no new test over a bad one: one that tests mocks, copies the implementation, or depends on timing.

## Steps

1. **Understand the bug.** Intended behavior, current behavior, the path, the smallest reproduction.
2. **Pick the narrowest check** already used for that code (unit, component, `*.int.test.ts`). Add a new test file
   rather than editing the middle of a big shared one in `extension/tests/`.
3. **Write the failing test first**, from the requirement (see `docs/engineering-principles.md` rule 14). Fix the
   class, not one input: add variants and the cases that must stay unchanged.
4. **Run it before the fix** and confirm it fails for the intended reason.
5. **Fix** with the smallest production change that satisfies the behavior.
6. **Rerun** the test, then the nearby tests.

## Guardrails

- Never change a test to match a wrong implementation, or weaken an assertion without a clear reason.
- Keep the test focused on the bug; no unrelated fixture churn.
- Fixes to the content-script boundary, secrets or blocking fail closed; the test covers the case that must be refused.

## Report

Name the test that failed before and the failure it gave, and the run that passes after. If you could not show a
failing-before result, say why and name the check you used instead.
