# Session pickup

Read the prior trail; don't redo it.

1. Find the trail: a transcript under `~/.claude/projects/<workspace-slug>/` (the slug is the workspace path with `/` and
   `.` turned into `-`; read only this workspace's folder), a cloud session link, a pushed branch, or a decision log. Read
   the overview and the last messages first, then scan back for decision points. Parse a long transcript in a subagent and
   keep the reduced timeline.
2. Rebuild the state: the branch and worktree, what landed (`git log`, `git diff` against the base), open todos,
   decisions made. The trail is authoritative input; resist re-deriving it.
3. Diff done against pending. Name the resume point. Don't re-run the old repro or redo finished work.
4. Route the rest to the matching playbook: continue, ship a finished recommendation, ratify or override a prior
   conclusion, or postmortem a failed run.
5. Verify the inherited claims against the original goal on the real artifact; a prior self-report is not proof.

**Reply:** where the prior agent stopped, what you inherited versus redid, the resume point, the outcome.
