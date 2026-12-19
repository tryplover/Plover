---
name: why
description: Answer "why does X work this way" from the record. Use for design rationale, regressions, why a threshold or rule exists, or before changing code whose reason isn't obvious (the worker, storage, auth, blocking, plan limits).
---

# Why

Answer from the record, not the code. Read the commits (`git log -S`, `git blame`) and PR discussions that introduced
the target and each later change, the linked issues, and `docs/` and `docs/plans/` when the trail is thin. Cite what the
authors wrote, mark your own inferences as inferences, and say what the record does not answer. Use `rg` and `gh api`
for the search; never guess a reason the record doesn't give.
