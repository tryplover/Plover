# Refactoring

The structure changes; the behavior does not. A found bug or missing feature is split out and shipped separately.

1. Pin the behavior first: a characterization test, snapshot or equivalence script that captures current behavior before
   anything moves. Type check and lint are not a pin.
2. Name the structure the code is missing (`docs/engineering-principles.md` rule 5). Keep boring code when the shape is
   clear and local. The reshape must delete branches or invalid states, not add indirection.
3. Name the target layout, types and call graph as if built today. Across a function boundary, run `architect`.
4. Subtract first: dead code, one-caller wrappers, redundant validators, orphan references. The smallest change that
   reaches the shape ships.
5. Move in small behavior-preserving steps, each green against the pin. Migrate every caller and delete the old API in
   the same wave; no shims. Spot-check renames against the files (strings, prose and back-references get missed).
6. Prove behavior is unchanged on the real artifact: an old-versus-new output diff, a replayed baseline, or a smoke run.
   For secrets, the content-script boundary, manifest permissions, blocking rules and plan limits, follow `CLAUDE.md` (architecture rules, adversarial review).
7. Keep it only if reader load drops somewhere (`docs/engineering-principles.md` rule 8); otherwise revert.
8. Order commits: subtraction, reshape, follow-on cleanup. Run `playbooks/opening-a-pr.md`.

**Reply:** the structure that changed, the pin, the equivalence proof, the reader-load change, what shipped and what was reverted.
