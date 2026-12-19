# Perf issue

You own the measurement story. Tie every fix to a measurement; never read source instead of measuring.

1. Capture a baseline on the real path (a timed run, a trace, the proxy bill per application). Vet it, and every later
   number, with `benchmark-checklist`.
2. Read the code to ground hypotheses. Try the mantras cheapest first and stop when one meets the target:
   1. Don't do it: stop work whose result nothing uses.
   2. Do it, but don't do it again (cache, dedupe).
   3. Do it less.
   4. Do it later.
   5. Do it when nobody is waiting.
   6. Do it concurrently.
   7. Do it cheaper.
3. Plan the fix from the evidence; `architect` if it crosses a function boundary. Review the diff. Capture the post-fix run.
4. Compare the artifacts. "Inconclusive" or the wrong surface is not a pass.
5. Cite the measurement in the PR; run `playbooks/opening-a-pr.md`. For a sustained loop against a target, use `playbooks/hillclimb.md`.

**Reply:** baseline, post-fix number, delta, artifact path.
