---
name: no-comments
description: Remove comments that only restate the code, and reshape the code behind comments that excuse a surprise. Use when cleaning an area of the repo, before a PR that touched many files, or when asked to "remove comments" or "clean up comments".
---

# No comments

Comments say why, never what (`docs/code-style.md` rule 12). This skill runs the `comment-sicko` subagent over a scope,
then acts on what it finds.

## Scope

The files or diff the caller names. Otherwise the diff against `origin/main`, including the working tree.

## Steps

1. Spawn the `comment-sicko` subagent with `model: "sonnet"` and the scope. It reports; it edits nothing.
2. Check its report against the diff. Reject a deletion that removes a reason the code can't show (a race, a tenancy
   rule, an MV3 or Chrome API quirk, an outside system's quirk). Keep those comments, or say why they stay.
3. Delete the accepted comments. Delete dead paths and unused parameters the comments were excusing.
4. For each `MUST RESHAPE` flag, make the smallest in-scope fix that makes the behavior obvious: a rename, an
   extracted function, a type. If it needs a wider design, sketch it with the `architect` skill and report it open.
   Never bolt a guard onto a symptom.
5. A comment that says `do not remove` or `talk to X before changing` about our own code is a missing test or lint
   rule: offer the cheapest one (`docs/engineering-principles.md` rule 19) in the report.
6. Run the checks for the touched area, then report the deletion count, the reshapes, and the open items.
