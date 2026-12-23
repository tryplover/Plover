---
name: pre-pr
description: >
  The checklist to run right before opening a pull request or pushing more
  commits to one, in any repo: strip comments the branch added, a quality
  review, an architecture check with refactor suggestions, the repo's own
  PR requirements (checks, screenshots), then a short report; once the PR is
  open, an independent review, fixes and the merge. Use before every
  `gh pr create` or push to an open PR, and for "/pre-pr", "pre-PR check",
  "is this ready for a PR".
---

Run these in order on the branch's diff against its base (`git diff origin/main...HEAD`, or the PR's base). Fix
what you find, then report.

## 1. No new what-comments
Remove every comment the branch adds that only restates the code: `//`, `/* */`, JSDoc, JSX `{/* */}`, `#`, in source
and tests. Keep a comment that gives a reason the code can't show (a race, a tenancy rule, a retry trade-off, an
MV3 or Chrome API quirk; see rule 12 in `docs/code-style.md`). Leave comments that were already there. Docs a repo
requires (for example a commented `.env.example`) are not code comments. Better still, name things so they need none.

Quick find: `git diff origin/main...HEAD -U0 | grep -E '^\+.*(//|/\*|\{/\*|^\+\s*#)'`, then read each hit.

## 2. Quality review
Run the `ponytail-review` skill on the diff, with `REVIEW.md` for what counts as important here: correct, safe, holds under load, risky code tested, fast enough, every
line needed. Fix real findings; drop ones that don't hold up.

## 3. Architecture check
Read the changed code together with what it connects to, then ask:
- Does it live in the right place, or is it a one-off where a shared component, helper or variant already exists?
- Did it copy logic that should be shared, or add a special case where the general rule should change?
- Does a UI rule disagree with what the server enforces (a button the server will refuse, a state it can't reach)?
- Is anything now dead (old components, props, flags, copy) that should go in the same PR?

Suggest refactors in the report. Do small, safe ones now; list bigger ones for the owner to decide.

## 4. The repo's own rules
Read the repo's `CLAUDE.md` / `CONTRIBUTING.md` and do what it asks before a PR. Typical ones:
- The checks CI runs (lint, typecheck, tests, build), run locally first. Targeted tests while iterating, one full run
  at the end.
- Screenshots or a recording of every screen or state a visible change touches, labelled, in the PR.
- A test that fails without the fix and passes with it, for bug fixes.
- Commit and PR rules (signing, message format, no generated-by lines if the repo bans them).

## 5. Report
In the turn, a few short lines: comments removed (count), review findings fixed or dropped, refactors done or
suggested, which checks ran and their result. Then open or update the PR.

## 6. After the PR is open: review, fix, merge
Where the repo's `CLAUDE.md` sets an auto-merge flow, carry on to the merge without asking the owner again. Plover
does not: stop after step 2 and leave the merge to the owner (stack mechanics: `plover-git-safety`).
1. Delegate the review to a separate subagent (the Agent tool); never review your own PR. Give it the diff and the
   issue, never your conclusions. For anything that touches secrets, the content-script boundary, manifest permissions, blocking rules and plan limits, brief it to try to break the change
   (adversarial).
2. Fix every finding, push, and re-run `pre-pr` and the checks. You may show a finding doesn't hold up, but for
   the sensitive areas above the reviewer must confirm that, and reviews the fix commits once more.
3. Merge only when the review has passed and the checks are green: CI on the PR, plus the repo's local checks. When
   several PRs are ready, merge them one at a time onto origin/main in a scratch worktree and run the checks there.
4. Never merge on red CI and never override a red job; a re-run that goes green counts. A failure that is also red on
   main is reported to the owner and the PR waits. Never skip or disable a test to get green.
5. In repos that have one, merge with the repo's merge script, never a raw merge call: it squashes, titles the commit like the PR,
   and refuses unless the PR is ready and every check on its head (not only `test`) has finished green. Changes to the merge flow itself (CLAUDE.md "Merging", this skill) are
   merged by the owner. Report what merged and what the review found, in a few lines.
