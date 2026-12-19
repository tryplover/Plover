import { useState } from "react";
import type { Command } from "@/shared/messages";
import type { PanelView } from "@/ui/components/NavBar";
import { useCommand } from "@/ui/hooks/useCommand";

export function usePanelCommand(activeView: PanelView) {
  const { run: runCommand, error } = useCommand();
  const [errorView, setErrorView] = useState<PanelView | null>(null);

  async function run(command: Command): Promise<boolean> {
    const ok = await runCommand(command);
    setErrorView(ok ? null : activeView);
    return ok;
  }

  return {
    run,
    error: errorView === activeView ? error : "",
    clearError: () => setErrorView(null),
  };
}
