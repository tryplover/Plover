# Hillclimb

Sustained improvement of one measurable thing against a target (a one-off fix is Bug fix or Perf issue). One change, one
measurement, keep or revert. Never stack untested changes; never claim a win from reading code.

1. Ground the workload before choosing the metric: name the realistic dimensions that move it (data size, state,
   concurrency) and pick a case that reproduces the complaint. Fix one metric, the direction that counts as better,
   and a stop predicate that pairs a target with a minimum number of attempts, so a lucky early win can't end the run.
2. Build the measurement harness, prove it separates easy cases from the target case, then freeze it. Vet it with
   `benchmark-checklist`, and make it print its error count and a count of the work done. One repeatable command emits
   the metric, sampled enough to clear noise (median of N). Record the baseline and a green run of the regression gate.
3. Open a decision log with `show-me-your-work`: one row per attempt (hypothesis, change, before, after, delta, tests,
   kept or reverted). Keep it out of git.
4. Ground each hypothesis in a specific mechanism ("defer X off the boot path because it blocks first paint"), not "try
   memoizing something". For perf, order by the mantras in `perf-issue.md`.
5. Loop, one hypothesis per iteration: hand the change to a subagent with a tight scope and review the diff, measure
   before and after with the frozen harness, run the regression gate. Keep only when the metric moves past noise and the
   gate stays green; otherwise revert it in full. One commit per accepted fix, staging only the files you changed.
   Independent hypotheses can run in parallel, each in its own worktree.
6. On a plateau, pivot category, combine near-misses, re-read the source. Correctness and simplicity outrank the number:
   revert a win that breaks behavior, keep a simplification that holds the number.
7. Stop when the predicate is met, or the remaining ideas aren't worth their cost. Never relax the predicate.
8. Run `playbooks/opening-a-pr.md` with the accepted commits in order.

**Reply:** metric and target, baseline to final with percent change, iterations (kept versus reverted), each accepted
fix in one line, the log path, the next idea you would try.
