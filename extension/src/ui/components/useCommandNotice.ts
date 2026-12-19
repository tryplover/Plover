import { useState } from "react";
import type { Command } from "@/shared/messages";
import { useCommand } from "@/ui/hooks/useCommand";

export function useCommandNotice() {
  const { run: runCommand, error } = useCommand();
  const [hidden, setHidden] = useState(false);
  async function run(command: Command): Promise<boolean> {
    setHidden(true);
    const ok = await runCommand(command);
    setHidden(false);
    return ok;
  }
  return { run, error: hidden ? "" : error, clearError: () => setHidden(true) };
}
