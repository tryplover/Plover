---
name: architect
description: Sketch types, signatures and module structure before code. Use for non-trivial work (a new feature area, a refactor that crosses folders, a change where jumping to code would lock in the wrong shape).
---

# Architect

Before writing code, trace every system the change touches (the web page, the API route, the MCP tool, the database
query, the portal driver). Then sketch two different shapes for it (types, signatures, module boundaries) and pick the
one where each piece of state has one owner, each task has one way to do it, and callers need to know least.
Redesign instead of patching if workarounds repeat (`docs/engineering-principles.md` rules 4 and 5).

Stop at the sketch: types and signatures in a short list or a code block in the PR description or the turn. Name where
the new files go by `docs/code-style.md` (rules 9 and 10). Then implement.
