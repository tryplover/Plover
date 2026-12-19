# Engineering principles

How agents and teammates decide things. `docs/code-style.md` covers how code reads; this page covers what to build and
how to prove it. Adapted from the Tern repo, which adapted it from Cursor's open-source pstack plugin (MIT, see
`.claude/skills/PSTACK-LICENSE`). Agents follow it without being asked, and every brief to a subagent says to read it.

## Build less

1. **Subtract before you add.** Delete dead code, unused flags and stubs first, then build on the simpler base. Design
   for what users do today, not for edge cases nobody has hit. Code with no caller may be the pure logic for a
   planned feature: check `docs/DESIGN.md` §9 before deleting it.
2. **Smallest diff that solves it.** Decide each thing in one place and pass the result on. Add no layer, option or
   file the change doesn't need (named helpers that make code read better are not that, see `docs/code-style.md`).
3. **Migrate callers, then delete the old API** in the same PR. No compatibility layers when nothing outside the repo
   depends on them. Delete tests that only pin the old internals. (Stored data already on users' machines is outside
   the repo: a `chrome.storage` shape change still needs a migration.)
4. **Redesign, don't bolt on.** When a new requirement lands, ask what you would build if it had been there from the
   start, and change every file that follows from that answer.

## Model it right

5. **Get the data shape first.** Define the types, trace how they are read, then write logic. Two booleans that must
   stay in sync, or an if/else chain that grows by one branch per feature, mean the shape is wrong: use a discriminated
   union, a map or a state machine (the timer's `machine.ts` is the model).
6. **Parse at the boundary, trust inside.** Runtime messages, `chrome.storage` reads, Google and Supabase responses,
   env vars and JSON go through one parse step into a named type. Inside, no re-validation and no `as` casts. Business
   logic is pure functions in `src/features/` that a thin `worker.ts` calls.
7. **Make illegal states unrepresentable.** Brand ids that share a primitive, switch exhaustively
   (`const unreachable: never = value`), prefer `satisfies` to `as`, derive types instead of hand-writing a twin.
8. **Fewer layers, less hidden state.** Inline pass-through wrappers that add no name or meaning. Prefer returns over
   mutation, locals over fields, fields over module state. The worker is the only writer of state.

## Fix things properly

9. **Fix the root cause.** Reproduce, then ask why until the answer is a wrong decision in our code. A guard, retry,
   swallowed error or clamp is a fix only when the state it handles is legitimate. Then search for the same fault
   elsewhere and fix the class.
10. **After two failed fixes, attack the premise.** Write down the one assumption every attempt shared and test it
    directly before the third attempt.
11. **Make state changes safe to run twice.** Alarm handlers, reconciles and storage migrations must converge on the
    same result after the service worker is killed at any step: read the current state, apply only the difference.
12. **Don't share a writer.** Every mutation goes through the worker's single command queue; pages and the content
    script ask, they never write.

## Prove it

13. **Check the real thing.** Run the feature, read the actual value, look at the diff. "It compiles", a self-report or
    a cached result is not proof. For UI, load the built extension (`pnpm build`, `pnpm e2e`) and look. When a check
    fails, doubt the check before the system.
14. **Test behavior, not internals.** A test passes when the behavior is right and fails when it breaks. Break the
    behavior in your head: if the test still passes it proves nothing. Change the internals: if it fails, it is pinned
    to them. Compute expected values from the requirement, not from the code under test. Use fake timers, never real
    sleeps.
15. **Explain the number.** Before trusting a speed-up, size or success rate, say what limits it and what else it could
    be measuring. Keep the run count with the number.
16. **Small verifiable units.** Order work so each step ends in a state you can check, and land it as its own commit
    (or its own PR in a stack). Failing test first, then the fix. Deletion before reshaping.
17. **Build the tool for non-trivial work.** For a sweep or migration, write the small script that does or checks it
    and rerun it, rather than editing by hand. Commit it when the work outlives the session.

## Working

18. **Don't block on the person for reversible work.** Decide, do it, say what you chose. Ask only for what can't be
    undone (a store release, bulk deletes, messages to other people) or when the goal itself changes.
19. **A repeated correction becomes structure.** If you write the same instruction twice, add a lint rule, a CI check
    or a script instead (`scripts/check-code-rules.mjs` is one). Footguns go in a `plover-*` skill (`CLAUDE.md`).
20. **Guard the context.** Send bulk reading to a subagent and keep its summary, not its raw output. Cap scope per
    phase.
21. **Comments say why, never what.** Delete narration, banners and commented-out code. A suppression
    (`@ts-ignore`, `eslint-disable`) needs a reason after `--`, and is a last resort: fix the cause first.
22. **Plain writing** in docs, PRs and UI copy: short sentences, the plain word ("use", not "utilize"), say what it does
    and give the number, no filler openers or closers, no decorative emoji.
