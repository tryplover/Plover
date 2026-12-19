# Autonomous run

Define done, then drive to it without stopping.

1. State the exit condition as a checkable predicate before the first iteration (tests green, repro fixed, all N PRs
   merged, pixel diff zero).
2. Pick the wake mechanism: for an event (CI, a merge), subscribe to it where the session offers a subscription and end
   the turn, with a long heartbeat as fallback (without one, a scheduled check); with no event, a scheduled check sized to when the result is worth re-reading. Never poll in a loop.
3. Each iteration: the smallest change the evidence justifies, verified against the predicate, committed if it advanced,
   discarded if not. A tweak that "might help" gets reverted. Verify each unit before the next.
4. Mid-run discoveries that serve the goal are yours (broken skills, related bugs, flaky checks, review noise). Put
   out-of-band fixes in their own PR. Surface only irreversible actions, product calls no experiment can settle, or a real
   dead end.
5. Log each iteration with `show-me-your-work`.
6. Stop when the predicate is met. A plateau is not a stop: pivot. Never relax the predicate to declare victory.

**Reply:** the exit condition, iterations run, what landed, what was discarded, the final predicate state.
