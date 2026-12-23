# Agents

Read [CLAUDE.md](CLAUDE.md). It holds the project rules for every coding agent, whatever the tool.
[REVIEW.md](REVIEW.md) is for reviewers.

In a fresh sandbox:

- `./setup.sh` installs pnpm (pinned through corepack) and the dependencies. Node 22, as in `.nvmrc`.
- `bash scripts/check.sh` must pass before you finish.
- `pnpm dev` needs a desktop browser. `.claude/skills/verify/SKILL.md` drives the built extension headless instead.
- Supabase and Google values are absent in a sandbox, and no test needs them.
