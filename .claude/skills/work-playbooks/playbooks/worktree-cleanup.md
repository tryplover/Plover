# Worktree and disk cleanup

This is the one playbook that deletes state with no code review to catch a slip, so the gates are the review.

1. Snapshot: `df -h /`, then list worktrees from `git worktree list` (never hand-typed paths). For each, record size, age,
   whether its branch is merged to `origin/main`, uncommitted work (`git status --short`), and its PR state
   (`gh api repos/<owner>/<repo>/pulls?head=<owner>:<branch>`).
2. The bucket is advice, not permission. A worktree used by an active session, a pinned chat or a running agent is in
   use even if it looks stale; ask the person or check running processes before deleting.
3. Uncommitted work pauses: show the diff and get a decision, since a clean worktree is recoverable from its branch and
   uncommitted work is not. Untracked throwaway can go, but name the files.
4. Remove the confirmed set: `git worktree remove --force <path>`; if the folder survives on ignored build output,
   delete it, then `git worktree prune`. Branch refs survive.
5. Other reclaimers, only for caches the person hasn't said to keep: package caches (pnpm store, npm, uv), Playwright
   browsers, Docker images and build cache (`docker system df` first), `extension/.output` and `extension/coverage` folders.
6. Confirm with `df -h /` and list again.

**Reply:** disk before and after, the worktrees pruned, and a one-line reason for each held back.
