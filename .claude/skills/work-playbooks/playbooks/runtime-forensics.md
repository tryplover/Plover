# Runtime forensics

Instrument the live process; don't theorize from source. The deliverable is a cited diagnosis, not a fix.

1. Capture the live signal: a CPU profile for a spinning process (`node --cpu-prof`), a heap snapshot for a leak, a
   Playwright trace or a CDP trace for a browser glitch or a stuck portal run. A real artifact, not a guess.
2. Reduce it to the smoking gun: the hot function, the retainer chain from the leaked object to a GC root, the loop
   firing without input. Parse large artifacts in a subagent and keep only the finding in the main thread.
3. Prove the mechanism before believing it: add instrumentation to the running process, or evaluate a probe in the page,
   to confirm the hypothesis cheaply.
4. Map the finding to source: file, symbol, the line that allocates or schedules.

**Reply:** the signal captured, the reduced finding, how you proved the mechanism, the source location, artifact paths.
No fix unless asked; hand back to Bug fix or Perf issue.
