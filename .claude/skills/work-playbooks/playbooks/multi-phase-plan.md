# Multi-phase or multi-PR plan

The plan is the deliverable; do not implement. An owner runs it box by box and the person audits from the evidence.

1. One or two files with an obvious approach: skip the plan and say so.
2. Settle open questions by prototype (`prototype.md`). Ask the person only about a product or preference call no run
   can settle.
3. Write the plan file under `docs/plans/`: what changes, the PR ids in landing order, the dependency graph (which are
   independent and which wait), and the files each may touch. One section per PR, one change each, with checkboxes for
   its dependencies, files, the change, the result you will see, and its verification.
4. Tests alone are not verification. Each PR names a live check (drive the real surface with a scenario and a pass
   predicate) and, where speed or cost matters, the metric, the probe, the baseline measured first, and the number that fails.
5. Hand back the plan path and stop. Execution starts on the person's go.

**Reply:** the plan path, the PRs with their dependencies, and what stays unproven.
