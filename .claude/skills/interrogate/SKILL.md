---
name: interrogate
description: Adversarial review where reviewers try to break a change or design and only run-proven findings count. Use for "adversarial review", "stress test this", "find blind spots", and for changes to secrets, the content-script boundary, manifest permissions, blocking rules and plan limits (`CLAUDE.md` requires it).
---

# Interrogate

Adversaries try to break a change or a design. A finding survives only when a run proves it. Report findings; apply no fixes.

## Frame

The scope is what the person names, else the branch diff from its merge base through the working tree. State the intent
with `in-your-own-words` from the messages, commits and PR description. When the intent is unclear, state your reading and proceed.

## Fan out

Spawn three adversaries (`model: "sonnet"`, plus one `opus` for a high-stakes change), each in its own worktree
(`isolation: "worktree"`, copy the uncommitted changes in), per `arena` phases A.3 to B. Give each the scope, the intent
and this brief:

> Break this change. Prove each finding with a run against the real code: a failing test, a repro script, or command
> output showing the wrong behavior. For a design or plan, run a prototype or probe the current tree. Keep repros in your
> own worktree. Report each finding with a title, the exact command, the output it printed, and the output the intent
> requires. Leave out anything you did not run: style, naming, structure, and risks that need a future change to matter.
> No findings is a valid result.

For content-script boundary, secrets and blocking changes also brief them with the commands a web page must not be able
to send and the data that must never reach a content script (`CLAUDE.md`, `docs/DESIGN.md` §2.3 and §6).

## Verify

Rerun each finding's command yourself. Keep a finding when the output shows the failure and the failure breaks the intent;
drop the rest; merge findings that share a root cause. Skip arena phases C to E: adversaries find different failures, so
keep every verified finding.

## Output

- **Intent**: the restatement.
- **Findings**: for each, the command, its output, how it breaks the intent, and which adversaries found it, or "no verified findings".
- **Dropped**: per adversary, how many findings were dropped and why.
