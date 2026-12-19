# Bug fix

You own the task: plan, review, verify. Every shipped line traces to evidence from a run. A guard that "might help" is a
hypothesis, not a fix; when evidence refutes one, revert what it motivated. Ship the smallest change the evidence justifies.

1. Reproduce it yourself, on the surface where it happens (a unit test with `fakeBrowser`, the built extension
   via `pnpm e2e`, the browser). Ask the person only with a stated reason you cannot reach it, after driving it as far as it goes. If it
   won't reproduce, synthesize the trigger, tighten the conditions, or add instrumentation until it fires.
2. Binary-search the cause. List hypotheses, rule them out with runtime evidence, split where it cuts the most space.
   Use the `why` skill for regression history. Confirm the surviving mechanism by a run before planning the fix.
3. Fix the class, not one company's form (`CLAUDE.md` "Fix the general case"): test variants from other companies and
   cases that must stay blank. If the fix crosses a function boundary, run `architect` first.
4. Verify on the same surface: the original repro now passes. "Inconclusive" or the wrong surface is not a pass.
5. Land the failing test before the fix in history (`tdd` skill when a cheap test exists).
6. Run `playbooks/opening-a-pr.md`.

**Reply:** what was broken, the root cause, the fix, how you verified. Paste the failing then passing output.
