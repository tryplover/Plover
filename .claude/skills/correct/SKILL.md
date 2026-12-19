---
name: correct
description: Find mistakes agents keep repeating in this repo and make each one impossible, preferring architecture, then types, then a lint or CI check, then a test, and prose last. Use when the same correction has been given twice, or when asked to harden the repo against repeated mistakes.
---

# Correct

Agents keep making the same mistakes here. Change the repo so the next agent can't. Assume every contributor is an agent
that sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Design the
repo so a change that looks right from one file is right for the whole repo.

## Find the mistake classes

Read recent commits, reverts, review comments, `CLAUDE.md`, the open issues (`gh api repos/tryplover/plover/issues`), and
comments that explain workarounds. Group mistakes into classes; a class counts once it has happened twice.

## Fix each class at the highest level that works

1. **Architecture.** One owner per piece of state, one supported way per task. Hide internals so the wrong import fails.
   Replace hand-synced lists with one source of truth. Delete old ways and dead code an agent would copy.
2. **Types and checks.** If bad code still compiles, add a lint or CI check whose error names the file, type or function
   to use instead (`scripts/check-code-rules.mjs` is the example). If the pattern is already common, fail only when a
   change adds more.
3. **Tests.** Fix or delete any test that still passes when its behavior breaks, or fails when only the internals change.
4. **Docs and agent rules last**, only for judgment calls nothing can fail on.

## Fix and prove

Fix the most frequent classes now, one commit each. Prove each new check fails on a real past mistake. Run the same
command locally and in CI. Exceptions go on the offending line with a reason (`-- why`).

## Keep the rule table

Keep a table in `CLAUDE.md` pairing each rule with what enforces it. Edits to `CLAUDE.md` go in a PR; changes to the
Merging section or `pre-pr` are merged by the owner. When the person corrects you, fix the mistake and
add the rule; if the rule was already there and nothing enforces it, that is a repeat, so fix it at the highest level in
the same change. Drop a rule once its mistake can't happen.

**Reply:** each class with its evidence, the level you picked, and why a higher level didn't work.
