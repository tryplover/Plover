# Pause safely

Leave a checkpoint a cold-start agent can resume from. Explicit requests only: on "keep going" or "don't stop", don't pause.

1. Stop at a safe boundary: finish the current atomic step or back out of it. Start nothing new; stop nested subagents.
2. Take no irreversible action to pause: no ready-for-review PR, no push beyond the branch and the draft PR `CLAUDE.md` already requires.
3. Make the work durable: commit uncommitted edits as one clear `wip:` commit on the current branch (say in the body if
   the tree is broken). Signing may be locked; then leave the work staged and write the ship steps down.
4. Write the resume note: intent, progress and what is verified, current state, next steps, key files, gotchas. Put it in
   a file (`/mnt/project-files/` when the person should get it, else `/tmp/<slug>-resume.md`). If a decision log exists,
   point at it.

**Reply:** where you are in the loop, what is on disk versus in your head (paths, no diff dumps), the commits and whether
the tree is clean, and the first action on resume.
