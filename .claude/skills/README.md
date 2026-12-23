# Skills

Instructions Claude Code loads for this repo. Run one with `/<name>`, or describe the task and Claude picks the
matching skill. A skill is a folder with a `SKILL.md` (a `name` and `description` up top, then the instructions).

## Plover reference skills

Footguns by area (`plover-auth`, `plover-extension-wxt`, `plover-testing`, ...). `CLAUDE.md` "Known footguns → skills"
says when to add to them. `verify` proves a change in the built extension. `product-qa-loop` runs the autonomous
product-improvement loop.

## Ported from Tern (pstack-derived)

Adapted from the Tern repo, which adapted them from Cursor's open-source
[pstack](https://github.com/cursor/plugins/tree/main/pstack) plugin (its MIT license is in `PSTACK-LICENSE`). The rules
they apply are in `docs/code-style.md` and `docs/engineering-principles.md`.

| Skill | Use it to |
|-------|-----------|
| `ponytail-review` | Review a change: correct, safe, holds under load, tested, fast, lean (MIT, `ponytail-review/LICENSE`) |
| `pre-pr` | The checklist before opening or updating a pull request, then an independent review and fixes |
| `work-playbooks` | Pick the playbook for a task (bug, feature, refactor, perf, investigation, prototype, babysit, pause, resume, eval) |
| `typescript-best-practices` | Rules for types, casts, boundaries and exhaustiveness while editing TypeScript |
| `tdd` | Fix a bug test-first when it has a cheap test |
| `architect` | Sketch types and module structure before non-trivial code |
| `blast-radius` | Find what a change could break elsewhere and prove the one fact it is safe because of |
| `interrogate` | Adversarial review: reviewers try to break a change and only run-proven findings count |
| `benchmark-checklist` | Vet a speed or size number before reporting it |
| `correct` | Make a repeated agent mistake impossible: architecture, types, a check, a test, prose last |
| `no-prose` | Replace rules in prose with code, types, lints and tests |
| `no-comments` | Delete comments that restate code and reshape the code behind excuses (runs the `comment-sicko` agent) |
| `unslop` | Cut AI tells from docs, PR text, issue text and copy |
| `technical-writing` | Write docs, plans and PR text so a tired engineer gets it on the first read |
| `why` | Explain why code is the way it is, from the record |

Not ported: Tern's product skills (`verify-tern`, `huntern`, `tern-onboarding`, `ui-rules`, `design-review`,
`daily-audit`, `backlog-destroyer`) and its auto-merge flow (`scripts/merge-pr.mjs`). Plover's owner merges, and
stack mechanics are in `plover-git-safety`.
