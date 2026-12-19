---
name: blast-radius
description: Find what a change could break somewhere else before it ships, and prove the one fact it is safe because of by running real code. Use before merging a small diff in a shared path (the command queue, storage schema, messages, the content-script boundary, blocking rules, auth, plan limits), for "what could this break", or when reviewing a diff you don't trust yet.
---

# Blast radius

Find what a change breaks somewhere else. Listing callers is not the job: `rg` does that in a second. The job is the
breakage grep won't show: another company's form, a saved answer, the MCP tool output, a database column, a wire
format, a feature flag, code three hops downstream.

## Don't trust your own writeup

A writeup that sounds right is worthless: it reads as convincing whether or not it is true. Find the one or two facts
the whole thing depends on and prove them by running code. For each fact, get as far down this list as is cheap, and
say where you stopped:

1. You said so. Worthless alone.
2. You pointed at the line: a real `file:line`, or the library's own source.
3. You showed the bad case can't happen, step by step.
4. You ran it: a script or test that calls the real code and fails loudly if you are wrong.
5. You reproduced it in the running app.

## Steps

1. **Read the change**: the symbols it adds, changes and deletes, and what it now does differently, including the part
   the diff doesn't spell out.
2. **Find the one fact it is safe because of**, such as "this branch only runs for a label that was already blank".
   If it holds, most risky cases clear at once. Spend your time here, not on a long list of maybes.
3. **Look where grep stops**: the pinned library version and its source, when things run (effects, teardown, retries),
   data that crosses a boundary (JSON the API returns, a column, a saved answer), and fills that must stay blank.
4. **Be honest about each risk**: a real chance and a real cost. Keep the confirmed ones; list the cleared ones
   separately. Cite real `file:line`, and never invent a caller.
5. **Prove the one fact** with a script or test that runs the real code; paste what happened.

## Hand back

- What it does, including the non-obvious part.
- The one fact it is safe because of, how far you got (1 to 5), and the proof, or "unproven".
- Risks (how it breaks, `file:line`, likelihood and cost, how to check), and what you cleared.
- The cheapest test or repro that catches the real bug, including the script you wrote.

Write it through `unslop`.
