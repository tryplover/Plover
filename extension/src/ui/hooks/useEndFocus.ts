import { useState } from "react";
import { useCommand } from "@/ui/hooks/useCommand";

export function useEndFocus(onStarted: () => void) {
  const [busy, setBusy] = useState(false);
  const { run, error, clearError } = useCommand();
  async function end() {
    setBusy(true);
    const started = await run({
      type: "unlock/start",
      goal: { kind: "endFocus" },
    });
    setBusy(false);
    if (started) onStarted();
  }
  return { busy, error, clearError, end };
}
