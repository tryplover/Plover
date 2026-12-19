# Authoring or changing a skill

Skills live in `skills/` (`.claude/skills` links there); `skills/README.md` lists them.

1. Write `skills/<name>/SKILL.md` with `name` and `description` in the frontmatter. The description says when to use the
   skill, in under about 200 characters; it decides when agents load it.
2. Check that referenced files exist and cross-skill links resolve.
3. Add a test case only when the skill has structure to test; skip for subjective ones.
4. Add the skill to the `skills/README.md` table; run `playbooks/opening-a-pr.md`.

When in doubt, delete. Keep only prose that changes a decision; tell the agent to do the thing and skip the reason
unless the rule is confusing without one. Point at structural sources (types, READMEs, config) instead of restating
them, and delegate to other skills by name. If a rule can be a lint or a check, make it one
(`docs/engineering-principles.md` rule 19). A workflow you keep repeating that isn't captured: propose a new skill.
