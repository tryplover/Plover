# Code style

Plover follows Clean Code. This page says what that means here, with examples from our own code. Every agent and
teammate follows it for new and changed code. When you touch a function that breaks a rule, leave it better than you
found it. Adapted from the Tern repo's code style.

`docs/engineering-principles.md` covers what to build and how to prove it. The architecture rules in `CLAUDE.md` and
`docs/DESIGN.md` §2.3 come first: nothing here overrides them.

## The one idea

**A function says what it does, not how.** Read any function aloud: it should sound like you explaining it to a
teammate ("stop the running timer, mark the task active, start a new block"). The how (storage keys, `chrome.*`
calls, date maths, message shapes) lives one click deeper, in a function whose name says what it does. Each level down
adds detail; nobody has to read past the level they care about.

## Rules

### 1. Names say what the thing is

- No single-letter or abbreviated names: not for variables, parameters, callback arguments or catch blocks.
  - `catch (error)`, never `catch (e)` or `catch (err)`.
  - `tasks.map((task) => ...)`, never `tasks.map((t) => ...)`.
  - An options object is named for what it holds, never `o` or `opts`.
- Booleans read as yes/no questions: `isPaused`, `hasSession`, `shouldBlock`.
- Functions are verbs (`resumeTaskNow`, `registerTaskHandlers`); values are nouns.
- If you need a comment to explain a name, rename it instead.

Bad (`features/tasks/worker.ts`):

```ts
const task = tasks.find((t) => t.id === taskId);
tasks.map((t) => (t.id === taskId ? { ...t, parked: null, lastActiveAt: now } : t));
```

Good:

```ts
const task = tasks.find((candidate) => candidate.id === taskId);
tasks.map((each) => (each.id === taskId ? markResumed(each, now) : each));
```

### 2. Code explains itself: name the chain, don't comment it

A chain of calls or a long condition makes the reader decode it. Wrap it in a helper whose name is the meaning:
`if (isTimerRunning(timer))` beats an inline `timer.phase !== "idle" && timer.pausedAt === null`.

### 3. One function, one concern

A function does one thing. If you can describe it with "and", split it. A function over roughly 40 lines is a signal
to look, not a hard limit: the test is one concern, not a line count.

A `register*Handlers` function is a table of contents: one `registerHandler(type, handleX)` line per command, with each
handler a named function below it. A React component renders; state wiring, derived values and event handlers that
grow past a few lines move into a hook or a named function beside it.

### 4. One level of abstraction per function

Don't mix "what" lines with "how" lines in the same function. If a handler calls `startTimerNow()`, it doesn't also
build `declarativeNetRequest` rules by hand or merge storage objects field by field. Push that detail into the
function that owns it.

### 5. Files read top to bottom

Put the high-level function at the top of the file. The helpers it calls go below it, in the order it calls them, and
their helpers below those. Reading the file from the top gives the summary first and the details after.

### 6. Validation is one named step

Guard clauses at the top of a function get bundled into one call that returns a valid input or a failure. The main
function then has one branch: was it valid? Parse data that crosses a boundary (a runtime message, a `chrome.storage`
read, a Google or Supabase response) once, into a named type, and trust it after that.

### 7. Keep nesting shallow

No more than about three levels of blocks or callbacks in one function. Extract the inner level into a named
function. Build nested types from named pieces instead of an object in an array in an object.

### 8. Platform calls stay in named functions

`chrome.*` / `browser.*` calls, storage reads and writes, and `fetch` to Google or Supabase live in small functions
named for what they get or change (`getLocal`, `setBlocking`, `buildRules`). Code that decides what to do
calls those and never builds a storage key, a DNR rule or a request URL inline. State changes go through the worker's
command queue (`CLAUDE.md` architecture rules).

### 9. Folders group by purpose

When a folder has more than about eight files, or a few files share a concern or a name prefix, give that concern a
subfolder. Someone opening the folder should see a handful of named areas, not a flat list. Feature code stays in
`src/features/<name>/`; cross-context code in `src/shared/`; React views in `src/ui/`.

### 10. Files stay small and do one thing

- A file is normally under about 250 lines. Past about 400 lines it is split by concern, unless it has a reason to
  stay whole (a table of data, generated code).
- Name the pieces for what they do (`free-window.ts`, `panel-height.ts`), never `helpers`, `utils` or `misc`.
- A feature folder has one obvious entry file that reads top to bottom (rule 5). The other files are the details it
  calls.
- Something used by two folders moves to a shared folder. Something used by one stays beside its caller.

### 11. Constants sit next to the code that uses them

- Magic values (limits, durations, alarm names, error messages) get a name that says what they mean:
  `CELEBRATE_MS`, `FETCH_TIMEOUT_MS`.
- A folder with several of them may keep a `constants.ts` holding values only. A folder with one or two keeps them at
  the top of the file that uses them.

### 12. Comments say why, never what

Names say what the code does (rule 2). A comment is for a reason the code can't show: a race, an MV3 service-worker
lifecycle rule, a Chrome API quirk, a privacy constraint. Keep these and write them when you add such code. A comment
that restates the next line gets deleted.

## What lint checks

`extension/eslint.config.js` enforces the mechanical parts: single-letter names (`id-length`), names like `err` and
`res` (`id-denylist`), deep nesting (`max-depth`, `max-nested-callbacks`), long functions (`max-lines-per-function`),
files over 400 lines (`max-lines`), too many parameters (`max-params`) and branchy functions (`complexity`). They are
errors: the codebase passes them all, so reshape the code rather than disabling a rule.

`scripts/check-code-rules.mjs` (run by CI) fails on `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `as any`, an
`eslint-disable` with no `-- reason`, and a `file://` URL built from a path. It also fails when a file has more
`as unknown as` casts, `as` casts on `.json()`/`JSON.parse`, or real-clock sleeps in unit tests than
`scripts/code-rules-baseline.json` allows (new files get 0). When you remove some, lower the baseline with
`node scripts/check-code-rules.mjs --update-baseline`.

Lint can't judge rules 4, 5, 6, 8, 9, 11 and 12. Reviewers and review agents check those against this page.
