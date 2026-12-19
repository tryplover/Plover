# Eval

Compare a variant (a skill edit, a prompt, an instruction) against an unmodified control, blind. Scale the design to the
change: skip a full eval for a mechanical fix, and use only the controls that can change the decision.

**Blinding.** In anything a candidate sees, no `eval`, `test`, `judge`, `experiment`, `rubric`, `score`, `compare`,
`benchmark`, `candidate` or `arena`. The prompt reads like an organic request: the goal, not the meta. Don't ask a
candidate which skills or files it used; grade that from its transcript. Use project-shaped folder names. Don't say other
candidates exist. The judge sees outputs only by a sanitized label, never a model name.

1. Frame and preregister: freeze the variants, tasks, checks, exclusion rule and promote threshold before running. Pair
   the variant with a control on identical (task, model) cells. Add a negative-control task when the edit could bloat
   unrelated work. Write deterministic checks first; a 3 to 6 criterion rubric only for subjective qualities.
2. Set up a separate working folder per candidate with the variant in place and any context an organic task would have.
3. Write organic prompts. Pilot the baseline once to rule out ceiling and floor effects.
4. Run candidates in parallel (`swarm` or `arena`), at least two trials per cell when randomness could flip the verdict.
   Report spread; call gaps inside the noise inconclusive.
5. Grade deterministically first. Then one blinded judge from a different model (`arena` phase C) when quality is a
   judgment, with A/B order swapped across two passes and a check that winners are not simply longer.
6. Verify adherence from transcripts, not self-report: treatment opened the variant; control never read sibling variants,
   git history or other runs. Read only this workspace's transcripts. Report intention-to-treat totals first.
7. Read every output yourself and compare with the judge. Disagreement means a biased model or an ambiguous rubric.

**Reply:** the variant, checks and rubric, per-candidate notes, the judge's verdict, your synthesis, and promote, trim or reject.
