# Trace forensics

The capture already exists (a `.cpuprofile`, a trace, a heap snapshot, a Playwright trace zip, a recorded run). Read it;
don't re-run it. Distinct from `runtime-forensics.md`, which instruments a live process.

1. Identify the format and load it with the right tool. Parse large artifacts in a subagent; keep the reduced finding.
2. Turn the raw artifact into something you can query (one row per sample, frame or node in sqlite) before you read.
3. Narrow to the cause: the frames holding the most time and the path to them; for a leak, the retainer chain to a GC
   root; for a stuck run, the step blocked and what it waits on.
4. Attribute to source through the artifact's own symbols. A frame with no source mapping is not yet a diagnosis; resolve
   it, or say the artifact does not carry it.
5. With a paired capture, diff before and after. Without one, label the finding the strongest hypothesis the artifact
   supports, not a confirmed cause.

**Reply:** the artifact and format, the reduced finding, the source location, paths, and whether a paired capture
confirmed it. No fix unless asked.
