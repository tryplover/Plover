import { useState } from "react";
import type { Command } from "@/shared/messages";
import type { PanelView } from "@/ui/components/NavBar";
import { useCommand } from "@/ui/hooks/useCommand";

export function usePanelCommand(activeView: PanelView) {
  const { run: runCommand, error, clearError } = useCommand();
  const [errorView, setErrorView] = useState<PanelView | null>(null);

  async function run(command: Command): Promise<boolean> {
    setErrorView(activeView);
    return runCommand(command);
  }

  return {
    run,
    error: errorView === activeView ? error : "",
    clearError,
  };
}
