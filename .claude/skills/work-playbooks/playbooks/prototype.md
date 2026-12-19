# Prototype

The prototype is a throwaway instrument for one decision; the real build follows `feature.md`. Speed over polish, no
tests, no abstractions. The rigor is in picking the right design cheaply. Propose variations nobody asked for.

1. Scope the decision: which layout, interaction or density; or, for an empirical fork, which behavior, timing or
   approach. No decision means no prototype; go to Feature.
2. If the design space is open, look at prior art and our own `docs/DESIGN.md` (§5 for UI) first, and pick directions before
   building. Skip when the direction is set.
3. Build it throwaway in a scratch folder outside the source tree (`/tmp/<slug>`): for a visual decision plain
   HTML/CSS/JS rendered in the browser; for a behavior or timing decision, the smallest script that exercises it.
4. For alternatives, put them behind one switcher, each labelled (build two or three competing versions and compare them side by side before committing).
5. Verify by observation: screenshot each variant and drive the interaction; for behavior, log the timing or print the output.
6. Present alternatives, tradeoffs and a recommendation. The output is the decision plus the throwaway, not shippable
   code. Hand the chosen direction to Feature (or `architect`).

**Reply:** the variants, the evidence (screenshots or observed output), tradeoffs, your recommendation and the scratch
path. Say plainly that the prototype is throwaway.
