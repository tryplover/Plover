# Opening a PR

The last step of every other playbook.

1. Run `pre-pr` (comments, quality review, architecture check, the repo's own requirements). Run `no-comments` over a
   large diff and `unslop` over the description.
2. Work from a branch off `origin/main` with unrelated work out of it; small ordered commits (subtraction, then reshape).
3. Follow `CLAUDE.md`: draft PR, a stack when the change spans module boundaries, no model names,
   the `docs/DESIGN.md` update for load-bearing paths, the checks CI runs.
4. Title: `type(scope): subject`, naming a real symbol when one carries the change. Body: a one-minute briefing: why,
   what changed, scope, rejected alternatives a reviewer would otherwise ask about, blast radius, verification.
5. Opening a PR does not start a babysit; ask for one (`babysit.md`) or subscribe to PR activity.
