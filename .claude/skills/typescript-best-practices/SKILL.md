---
name: typescript-best-practices
description: TypeScript rules for Plover. Use when reading or editing any .ts or .tsx file, designing types, or reviewing a function signature.
---

# TypeScript best practices

Start from the type-system and boundary rules in `docs/engineering-principles.md` (6 and 7), and the naming rules in
`docs/code-style.md`. Examples for each row: `references/patterns.md`.

| Rule | Summary |
|------|---------|
| Discriminated unions | Model variants with a `kind` literal so impossible states can't be represented. No optional-field bags. |
| Branded types | Brand primitives that share a type but differ in meaning (`UserId`, `DraftId`) with `string & { readonly __brand: "X" }`. Validate once at the boundary. A brand comes from a verifying type guard (`input is DraftId`), never from `as`. |
| Constructive modeling | Build the shape so the illegal value can't be constructed: `[T, ...T[]]` for non-empty, `start` plus `duration` for a range. Not a runtime guard. |
| Simplest total type | Keep `T[]` while every operation on it stays total. Use a non-empty type only where the loose type forces `!`, a cast, or a "should never happen" throw. |
| `unknown` over `any` | External data is `unknown`. `as any` fails CI (`scripts/check-code-rules.mjs`). |
| Schemas before guards | Keep one parse function per boundary that returns a named type; don't scatter property checks through the code. |
| No `as` casts | Every `as` is a runtime crash waiting. Cast only after validation. |
| Narrowing hierarchy | Discriminant switch > `in` operator > `typeof`/`instanceof` > user-defined type guard > `as`. |
| Type guards | Must verify the claim. A lying guard is worse than `as`. Name them `isX` or `hasX`. |
| Exhaustiveness | In the `default` arm, `const unreachable: never = value;` so the compiler errors when a variant is added. |
| `satisfies` over `as` | Validates the value without widening literal types. |
| Boundary validation | Parse where data crosses in (runtime messages, `chrome.storage` reads, Google API responses, env, JSON) into a named domain type. `Record<string, unknown>` stops at that parse. Trust types inside. |
| Derive types | Use `Pick`/`Omit`/`Parameters`/`ReturnType`/`Awaited`/`typeof` before declaring a new interface. |
| Object args | Pass an object, not positional arguments, past four parameters (`max-params` warns above 4). Skip on hot paths. |
| Real tests | Don't mock what you can run. Mock only what can't run locally (Google, Supabase); use WXT's `fakeBrowser` for `chrome.*`. |
| Logging | Use the structured logger with an id to debug from. No `console.log` in shipped code. |
