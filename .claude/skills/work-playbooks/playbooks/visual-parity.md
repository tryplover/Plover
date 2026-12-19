# Visual parity

The baseline is the spec; you don't touch it. Equivalence is verified by image diff, not by eye.

1. Build the baseline first: a visual regression harness (Playwright screenshots) that captures the current component in
   all its states, and the target when matching two implementations. No baseline, no parity claim.
2. Held clauses: no harness changes, no baseline tampering, no restructuring a component to make a diff pass. If the
   baseline looks wrong, stop and ask.
3. Migrate one component at a time; parallel work gets its own worktree each. Shared primitives go first.
4. Verify each component against its baseline by image diff. A nonzero diff fails; look at the pixel delta and loop
   until it is zero.
5. Run `playbooks/opening-a-pr.md` per component or safe batch, with the screenshots `CLAUDE.md` asks for.

**Reply:** components migrated, each diff result, the baseline harness location, what is left.
