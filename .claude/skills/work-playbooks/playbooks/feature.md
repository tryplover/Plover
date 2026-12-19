# Feature

You own the design: plan, review, verify.

1. Read the affected subsystem. Run `architect` for the shape; name the data shape and its structure first (a state
   machine over booleans, a table over branching, a typed model over repeated assumptions).
2. Check open PRs for the same files (`CLAUDE.md` "Claim work with an early PR"). Open a draft PR after the first commit.
3. Decide what can run in parallel: disjoint files and layers can; shared writes serialize. Give each worker its own
   branch or worktree. If one worker is best, say why.
4. Build in small units; verify each on the real surface before the next; one commit per unit. When the shape has
   several valid answers, try `arena`. Port a shared-primitive improvement to every consumer and check each.
5. For UI: `ui-rules`, `/design` screenshots, `design-review` before the PR (`CLAUDE.md`).
6. A contested design gets `interrogate` before shipping.
7. Run `playbooks/opening-a-pr.md`.

**Reply:** what you built, what you chose and why, open decisions. A table for design alternatives.
